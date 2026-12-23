import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';
import Playlist from '../models/Playlist.model.js';
import PlayHistory from '../models/PlayHistory.model.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import { sendOtpEmail } from '../utils/email.js';
import {
  getLocalFileUrl,
  deleteLocalFile,
  deleteLocalFiles,
  deleteUploadedFile,
} from '../config/storage.js';
import {
  validateFullName,
  validateAllowedEmail,
  validatePasswordStrength,
} from '../utils/validators.js';
import { isAdminPortalRequest } from '../middlewares/auth.middleware.js';
import { invalidateCache } from '../utils/redisCache.js';
import {
  serializeUser,
  PUBLIC_USER_PROJECTION,
  SONG_INTERNAL_EXCLUSION,
  ARTIST_REF_FIELDS,
  ALBUM_REF_FIELDS,
} from '../utils/serializers.js';

const MAX_OTP_ATTEMPTS = 5;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_REFRESH_SESSIONS_PER_PORTAL = 5;
const ACCESS_COOKIE_MAX_AGE = 24 * 60 * 60 * 1000;
const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GENERIC_RESET_SENT_MSG =
  'If an account exists for that email, a 6-digit password reset code has been sent.';
const GENERIC_RESEND_MSG =
  'If eligible, a fresh 6-digit verification code has been sent to your email.';
const GENERIC_INVALID_OTP_MSG = 'Invalid or expired 6-digit verification code.';

const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const getHashFieldName = (isAdmin) =>
  isAdmin ? 'adminRefreshTokenHashes' : 'refreshTokenHashes';

const hasMatchingTokenHash = (hashes = [], candidateHash = '') => {
  if (!Array.isArray(hashes) || !candidateHash) return false;
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  return hashes.some((storedHash) => {
    if (typeof storedHash !== 'string' || storedHash.length !== candidateHash.length) {
      return false;
    }
    const storedBuf = Buffer.from(storedHash, 'hex');
    return (
      storedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(storedBuf, candidateBuf)
    );
  });
};

const isAdminRequest = (req) =>
  isAdminPortalRequest(req) || String(req.body?.portal || '').toLowerCase() === 'admin';

const getCookieNames = (isAdmin) => ({
  access: isAdmin ? 'adminAccessToken' : 'accessToken',
  refresh: isAdmin ? 'adminRefreshToken' : 'refreshToken',
});

const getCookieOptions = (maxAge) => {
  const configuredSameSite = String(process.env.COOKIE_SAMESITE || 'lax').toLowerCase();
  const sameSite = ['lax', 'strict', 'none'].includes(configuredSameSite)
    ? configuredSameSite
    : 'lax';
  const secure = process.env.NODE_ENV === 'production' || sameSite === 'none';

  const opts = {
    httpOnly: true,
    sameSite,
    secure,
    path: '/',
  };
  if (typeof maxAge === 'number') {
    opts.maxAge = maxAge;
  }
  return opts;
};

const setAuthCookies = (res, { accessToken, refreshToken }, isAdmin) => {
  const names = getCookieNames(isAdmin);
  res.cookie(names.access, accessToken, getCookieOptions(ACCESS_COOKIE_MAX_AGE));
  res.cookie(names.refresh, refreshToken, getCookieOptions(REFRESH_COOKIE_MAX_AGE));
};

const clearAuthCookies = (res, isAdmin) => {
  const names = getCookieNames(isAdmin);
  const opts = getCookieOptions();
  res.clearCookie(names.access, opts);
  res.clearCookie(names.refresh, opts);
};

// Store SHA-256 hashed refresh tokens separately per portal (Client vs Admin) so sessions never clobber each other
const generateTokens = async (user, isAdmin = false, replaceHash = null) => {
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  const nextHash = hashToken(refreshToken);
  const hashField = getHashFieldName(isAdmin);

  const currentHashes = Array.isArray(user[hashField]) ? user[hashField] : [];
  const filtered = replaceHash
    ? currentHashes.filter((h) => h !== replaceHash)
    : currentHashes;
  const updatedHashes = [nextHash, ...filtered].slice(0, MAX_REFRESH_SESSIONS_PER_PORTAL);

  await User.findByIdAndUpdate(user._id, {
    $set: { [hashField]: updatedHashes },
  });
  user[hashField] = updatedHashes;

  return { accessToken, refreshToken };
};

const generateSixDigitOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

// 1. Register User -> Always assigns role 'user' (never allows superadmin/admin signup)
export const registerUser = async (req, res, next) => {
  try {
    const validName = validateFullName(req.body.name);
    const validEmail = validateAllowedEmail(req.body.email);
    const validPassword = validatePasswordStrength(req.body.password);

    let user = await User.findOne({ email: validEmail });

    if (user && user.isEmailVerified) {
      throw new ApiError(409, 'An account with this email already exists. Please sign in.');
    }

    if (user && user.role !== 'user') {
      throw new ApiError(409, 'An account with this email already exists. Please sign in.');
    }

    const otp = generateSixDigitOtp();

    if (!user) {
      user = new User({
        name: validName,
        email: validEmail,
        password: validPassword,
        role: 'user',
        isEmailVerified: false,
      });
    } else {
      user.name = validName;
      user.password = validPassword;
      user.role = 'user';
    }

    await user.setHashedOtp(otp, 'signup');
    await user.save();

    await sendOtpEmail({
      to: validEmail,
      name: user.name,
      otp,
      purpose: 'verification',
    });

    res.status(200).json(
      new ApiResponse(
        200,
        { email: validEmail, requiresOtp: true },
        'Verification OTP has been sent to your email'
      )
    );
  } catch (error) {
    next(error);
  }
};

// 2. Verify SignUp OTP (atomic attempt counter + generic error copy)
export const verifySignupOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      throw new ApiError(400, 'Email and 6-digit OTP are required');
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+otpHash +otpExpiry +otpPurpose +otpAttempts +refreshTokenHashes'
    );
    if (!user || user.otpPurpose !== 'signup' || !user.otpHash) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    if (user.otpExpiry && user.otpExpiry < new Date()) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    // Atomically reserve an attempt slot BEFORE bcrypt.compare to prevent parallel brute-force TOCTOU races
    const reservedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        otpPurpose: 'signup',
        otpHash: user.otpHash,
        otpAttempts: { $lt: MAX_OTP_ATTEMPTS },
      },
      { $inc: { otpAttempts: 1 } },
      { new: true }
    ).select('+otpHash +otpExpiry +otpPurpose +otpAttempts +refreshTokenHashes');

    if (!reservedUser) {
      throw new ApiError(429, 'Too many invalid attempts. Please click Resend OTP.');
    }

    const isValid = await reservedUser.verifyHashedOtp(String(otp).trim());
    if (!isValid) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    const verifiedUser = await User.findOneAndUpdate(
      { _id: reservedUser._id, otpPurpose: 'signup', otpHash: reservedUser.otpHash },
      {
        $set: {
          isEmailVerified: true,
          otpHash: null,
          otpExpiry: null,
          otpPurpose: null,
          otpAttempts: 0,
        },
      },
      { new: true }
    ).select('+refreshTokenHashes');

    if (!verifiedUser) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    const { accessToken, refreshToken } = await generateTokens(verifiedUser, false);
    setAuthCookies(res, { accessToken, refreshToken }, false);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { user: serializeUser(verifiedUser), accessToken, refreshToken },
          'Email verified! Welcome to SonicWave.'
        )
      );
  } catch (error) {
    next(error);
  }
};

// 3. Resend OTP (enumeration-safe generic 200 response + 30s cooldown)
export const resendOtp = async (req, res, next) => {
  try {
    const { email, purpose = 'signup' } = req.body;
    const normalizedEmail = String(email || '').toLowerCase().trim();
    if (!normalizedEmail || !BASIC_EMAIL_REGEX.test(normalizedEmail)) {
      throw new ApiError(400, 'Please enter a valid email address.');
    }

    const normalizedPurpose = purpose === 'reset' ? 'reset' : 'signup';
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+otpHash +otpExpiry +otpPurpose +otpAttempts'
    );

    const eligible =
      user &&
      ((normalizedPurpose === 'signup' && !user.isEmailVerified) ||
        (normalizedPurpose === 'reset' &&
          user.otpPurpose === 'reset' &&
          Boolean(user.otpHash)));

    if (!eligible) {
      return res
        .status(200)
        .json(new ApiResponse(200, null, GENERIC_RESEND_MSG));
    }

    if (user.otpExpiry) {
      const issuedAtApprox = user.otpExpiry.getTime() - OTP_LIFETIME_MS;
      if (Date.now() - issuedAtApprox < OTP_RESEND_COOLDOWN_MS) {
        throw new ApiError(
          429,
          'Please wait 30 seconds before requesting another OTP code.'
        );
      }
    }

    const otp = generateSixDigitOtp();
    await user.setHashedOtp(otp, normalizedPurpose);
    await user.save({ validateBeforeSave: false });

    await sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      purpose: normalizedPurpose === 'reset' ? 'reset' : 'verification',
    });

    res
      .status(200)
      .json(new ApiResponse(200, null, GENERIC_RESEND_MSG));
  } catch (error) {
    next(error);
  }
};

// 4. Forgot Password (Supports Client Users, Admins & Super Admin; enumeration-safe)
export const forgotPassword = async (req, res, next) => {
  try {
    const normalizedEmail = String(req.body?.email || '').toLowerCase().trim();
    if (!normalizedEmail || !BASIC_EMAIL_REGEX.test(normalizedEmail)) {
      throw new ApiError(400, 'Please enter a valid email address.');
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res
        .status(200)
        .json(new ApiResponse(200, { email: normalizedEmail }, GENERIC_RESET_SENT_MSG));
    }

    const otp = generateSixDigitOtp();
    await user.setHashedOtp(otp, 'reset');
    await user.save({ validateBeforeSave: false });

    await sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      purpose: 'reset',
    });

    res
      .status(200)
      .json(
        new ApiResponse(200, { email: user.email }, GENERIC_RESET_SENT_MSG)
      );
  } catch (error) {
    next(error);
  }
};

// 5. Reset Password with OTP (atomic attempt counter + revokes both portal refresh lists)
export const resetPasswordWithOtp = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      throw new ApiError(400, 'Email, 6-digit OTP, and new password are required');
    }

    const validPassword = validatePasswordStrength(newPassword);
    const normalizedEmail = String(email).toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+otpHash +otpExpiry +otpPurpose +otpAttempts +refreshTokenHashes +adminRefreshTokenHashes'
    );
    if (!user || user.otpPurpose !== 'reset' || !user.otpHash) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    if (user.otpExpiry && user.otpExpiry < new Date()) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    // Atomically reserve an attempt slot BEFORE bcrypt.compare to prevent parallel brute-force TOCTOU races
    const reservedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        otpPurpose: 'reset',
        otpHash: user.otpHash,
        otpAttempts: { $lt: MAX_OTP_ATTEMPTS },
      },
      { $inc: { otpAttempts: 1 } },
      { new: true }
    ).select(
      '+otpHash +otpExpiry +otpPurpose +otpAttempts +refreshTokenHashes +adminRefreshTokenHashes'
    );

    if (!reservedUser) {
      throw new ApiError(429, 'Maximum OTP attempts exceeded. Please request a new code.');
    }

    const isValid = await reservedUser.verifyHashedOtp(String(otp).trim());
    if (!isValid) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    // Atomically consume the reset OTP before rotating password & revoking sessions
    const resetUser = await User.findOneAndUpdate(
      { _id: reservedUser._id, otpPurpose: 'reset', otpHash: reservedUser.otpHash },
      {
        $set: {
          otpHash: null,
          otpExpiry: null,
          otpPurpose: null,
          otpAttempts: 0,
          refreshTokenHashes: [],
          adminRefreshTokenHashes: [],
        },
      },
      { new: true }
    ).select('+refreshTokenHashes +adminRefreshTokenHashes');

    if (!resetUser) {
      throw new ApiError(400, GENERIC_INVALID_OTP_MSG);
    }

    resetUser.password = validPassword;
    resetUser.isEmailVerified = true;
    await resetUser.save();

    res
      .status(200)
      .json(new ApiResponse(200, null, 'Password reset successful! Please sign in.'));
  } catch (error) {
    next(error);
  }
};

// 6. Unified Login (Client Users, Promoted Admins, and .env Super Admin)
export const loginUser = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    const isAdmin = isAdminRequest(req);

    if (!email || !password) {
      throw new ApiError(400, 'Email and password are required');
    }

    const hashField = getHashFieldName(isAdmin);
    const user = await User.findOne({ email })
      .select(`+${hashField}`)
      .populate({
        path: 'likedSongs',
        select: SONG_INTERNAL_EXCLUSION,
        populate: [
          { path: 'artist', select: ARTIST_REF_FIELDS },
          { path: 'album', select: ALBUM_REF_FIELDS },
        ],
      });

    if (!user) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      throw new ApiError(401, 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Your account has been suspended');
    }

    // Enforce Admin Console RBAC BEFORE issuing any token or cookie
    if (isAdmin && !['admin', 'superadmin'].includes(user.role)) {
      throw new ApiError(
        403,
        'Access denied: Only the Super Admin or promoted Admins can access this console.'
      );
    }

    // Enforce email verification for standard users regardless of otpPurpose
    if (user.role === 'user' && !user.isEmailVerified) {
      const otp = generateSixDigitOtp();
      await user.setHashedOtp(otp, 'signup');
      await user.save({ validateBeforeSave: false });
      await sendOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        purpose: 'verification',
      });

      return res.status(403).json({
        success: false,
        requiresOtp: true,
        email: user.email,
        message: 'Verification OTP has been sent to your email',
      });
    }

    const { accessToken, refreshToken } = await generateTokens(user, isAdmin);
    setAuthCookies(res, { accessToken, refreshToken }, isAdmin);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { user: serializeUser(user), accessToken, refreshToken },
          'Signed in successfully'
        )
      );
  } catch (error) {
    next(error);
  }
};

// 7. Update User Profile (Excludes current user on duplicate check)
export const updateUserProfile = async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) throw new ApiError(404, 'User not found');

    if (req.file && req.file.size > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Profile picture must be less than 2MB');
    }

    if (name !== undefined && String(name).trim() !== '') {
      user.name = validateFullName(name);
    }

    let emailChanged = false;
    if (email !== undefined && String(email).trim() !== '') {
      const normalizedIncoming = String(email).toLowerCase().trim();
      const currentNormalized = String(user.email || '').toLowerCase().trim();

      if (normalizedIncoming !== currentNormalized) {
        if (user.role === 'superadmin') {
          throw new ApiError(
            403,
            'Super Admin email is managed via backend .env and cannot be changed here.'
          );
        }
        const validatedEmail = validateAllowedEmail(normalizedIncoming);
        const duplicateUser = await User.findOne({
          email: validatedEmail,
          _id: { $ne: req.user._id },
        });
        if (duplicateUser) {
          throw new ApiError(409, 'That email address is already in use');
        }
        user.email = validatedEmail;
        user.isEmailVerified = false;
        emailChanged = true;
      }
    }

    if (req.file) {
      const uploadedUrl = getLocalFileUrl(req, 'avatars', req.file.filename);
      if (user.avatarUrl) deleteLocalFile(user.avatarUrl);
      user.avatarUrl = uploadedUrl;
    }

    await user.save({ validateBeforeSave: false });

    const msg = emailChanged
      ? 'Profile updated! Please verify your new email the next time you sign in.'
      : 'Profile updated successfully';

    res
      .status(200)
      .json(new ApiResponse(200, serializeUser(user), msg));
  } catch (error) {
    if (req.file) {
      deleteUploadedFile(req.file);
    }
    next(error);
  }
};

// 8. Change Password
export const changeUserPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      throw new ApiError(400, 'Current password and new password are required');
    }

    const validNewPassword = validatePasswordStrength(newPassword);

    const user = await User.findById(req.user._id).select(
      '+refreshTokenHashes +adminRefreshTokenHashes'
    );
    if (!user || !(await user.comparePassword(currentPassword))) {
      throw new ApiError(401, 'Current password is incorrect');
    }

    user.password = validNewPassword;
    user.refreshTokenHashes = [];
    user.adminRefreshTokenHashes = [];
    await user.save();

    // Rotate fresh session tokens for the current portal only; all other sessions are revoked
    const isAdmin = isAdminRequest(req);
    const { accessToken, refreshToken } = await generateTokens(user, isAdmin);
    setAuthCookies(res, { accessToken, refreshToken }, isAdmin);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { accessToken, refreshToken },
          'Password updated successfully'
        )
      );
  } catch (error) {
    next(error);
  }
};

// 9. Delete Own Account (Blocks Super Admin self-deletion)
export const deleteUserAccount = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) throw new ApiError(404, 'User not found');

    if (user.role === 'superadmin') {
      throw new ApiError(403, 'The default Super Admin account cannot be deleted.');
    }

    const userPlaylists = await Playlist.find({ owner: user._id });
    deleteLocalFiles(userPlaylists.map((p) => p.coverUrl));
    await Playlist.deleteMany({ owner: user._id });
    await PlayHistory.deleteMany({ user: user._id });
    if (user.avatarUrl) deleteLocalFile(user.avatarUrl);

    await user.deleteOne();
    await invalidateCache('*');

    clearAuthCookies(res, false);
    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          null,
          'Your account, playlists, history, and uploaded files have been permanently deleted.'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const refreshAccessToken = async (req, res, next) => {
  try {
    const isAdmin = isAdminRequest(req);
    const cookieNames = getCookieNames(isAdmin);
    const hashField = getHashFieldName(isAdmin);
    const incomingRefreshToken =
      req.body?.refreshToken || req.cookies?.[cookieNames.refresh];

    if (!incomingRefreshToken || typeof incomingRefreshToken !== 'string') {
      throw new ApiError(401, 'Refresh token not provided');
    }

    const decoded = jwt.verify(incomingRefreshToken, process.env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    });
    const user = await User.findById(decoded._id).select(`+${hashField}`);

    if (!user || !user.isActive) {
      throw new ApiError(401, 'Invalid or expired refresh token');
    }

    const candidateHash = hashToken(incomingRefreshToken);
    if (!hasMatchingTokenHash(user[hashField], candidateHash)) {
      // Suspected refresh token reuse: revoke all sessions for this portal
      await User.findByIdAndUpdate(user._id, { $set: { [hashField]: [] } });
      clearAuthCookies(res, isAdmin);
      throw new ApiError(401, 'Session revoked due to invalid refresh token. Please sign in again.');
    }

    if (isAdmin && !['admin', 'superadmin'].includes(user.role)) {
      throw new ApiError(403, 'Forbidden: Admin privileges required');
    }

    const { accessToken, refreshToken } = await generateTokens(
      user,
      isAdmin,
      candidateHash
    );
    setAuthCookies(res, { accessToken, refreshToken }, isAdmin);

    res
      .status(200)
      .json(new ApiResponse(200, { accessToken, refreshToken }, 'Token refreshed'));
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }
    next(new ApiError(401, 'Unable to verify refresh token'));
  }
};

export const getCurrentUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select(PUBLIC_USER_PROJECTION)
      .populate({
        path: 'likedSongs',
        select: SONG_INTERNAL_EXCLUSION,
        populate: [
          { path: 'artist', select: ARTIST_REF_FIELDS },
          { path: 'album', select: ALBUM_REF_FIELDS },
        ],
      });

    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    res
      .status(200)
      .json(new ApiResponse(200, serializeUser(user), 'User profile fetched'));
  } catch (error) {
    next(error);
  }
};

export const logoutUser = async (req, res, next) => {
  try {
    const isAdmin = isAdminRequest(req);
    const cookieNames = getCookieNames(isAdmin);
    const hashField = getHashFieldName(isAdmin);
    const incomingRefresh =
      req.body?.refreshToken || req.cookies?.[cookieNames.refresh];

    let userId = req.user?._id || null;
    let tokenHash = null;

    if (incomingRefresh && typeof incomingRefresh === 'string') {
      tokenHash = hashToken(incomingRefresh);
      if (!userId) {
        try {
          const decoded = jwt.verify(incomingRefresh, process.env.JWT_REFRESH_SECRET, {
            algorithms: ['HS256'],
          });
          userId = decoded?._id || null;
        } catch {
          // Ignore expired/invalid refresh tokens on logout
        }
      }
    }

    if (userId) {
      if (tokenHash) {
        await User.findByIdAndUpdate(userId, { $pull: { [hashField]: tokenHash } });
      } else {
        await User.findByIdAndUpdate(userId, { $set: { [hashField]: [] } });
      }
    }

    clearAuthCookies(res, isAdmin);
    res
      .status(200)
      .json(new ApiResponse(200, null, 'Logged out successfully'));
  } catch (error) {
    next(error);
  }
};