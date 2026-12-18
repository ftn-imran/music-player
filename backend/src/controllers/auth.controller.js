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
} from '../config/storage.js';
import {
  validateFullName,
  validateAllowedEmail,
  validatePasswordStrength,
} from '../utils/validators.js';
import { invalidateCache } from '../utils/redisCache.js';

const MAX_OTP_ATTEMPTS = 5;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const generateTokens = async (user) => {
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  user.refreshToken = refreshToken;
  await user.save({ validateBeforeSave: false });
  return { accessToken, refreshToken };
};

const generateSixDigitOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const sanitizeUser = (user) => {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.refreshToken;
  delete obj.otpHash;
  delete obj.otpExpiry;
  delete obj.otpPurpose;
  delete obj.otpAttempts;
  return obj;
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

// 2. Verify SignUp OTP
export const verifySignupOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      throw new ApiError(400, 'Email and 6-digit OTP are required');
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) throw new ApiError(404, 'Account not found');

    if (user.otpPurpose !== 'signup' || !user.otpHash) {
      throw new ApiError(400, 'No active verification code found. Please request a new OTP.');
    }

    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
      throw new ApiError(429, 'Too many invalid attempts. Please click Resend OTP.');
    }

    if (user.otpExpiry && user.otpExpiry < new Date()) {
      throw new ApiError(400, 'OTP has expired. Please request a new code.');
    }

    const isValid = await user.verifyHashedOtp(String(otp).trim());
    if (!isValid) {
      user.otpAttempts += 1;
      await user.save({ validateBeforeSave: false });
      throw new ApiError(400, 'Invalid 6-digit verification code');
    }

    user.isEmailVerified = true;
    user.otpHash = null;
    user.otpExpiry = null;
    user.otpPurpose = null;
    user.otpAttempts = 0;

    const { accessToken, refreshToken } = await generateTokens(user);
    await invalidateCache('admin:stats*');

    res
      .status(200)
      .cookie('accessToken', accessToken, { httpOnly: true })
      .json(
        new ApiResponse(
          200,
          { user: sanitizeUser(user), accessToken, refreshToken },
          'Email verified! Welcome to SonicWave.'
        )
      );
  } catch (error) {
    next(error);
  }
};

// 3. Resend OTP
export const resendOtp = async (req, res, next) => {
  try {
    const { email, purpose = 'signup' } = req.body;
    if (!email) throw new ApiError(400, 'Email is required');

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) throw new ApiError(404, 'No account found with this email');

    const otp = generateSixDigitOtp();
    await user.setHashedOtp(otp, purpose === 'reset' ? 'reset' : 'signup');
    await user.save({ validateBeforeSave: false });

    await sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      purpose: purpose === 'reset' ? 'reset' : 'verification',
    });

    res
      .status(200)
      .json(new ApiResponse(200, null, 'A new 6-digit OTP has been sent to your email'));
  } catch (error) {
    next(error);
  }
};

// 4. Forgot Password (Supports Client Users, Admins & Super Admin)
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) throw new ApiError(400, 'Please enter your registered email address');

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) throw new ApiError(404, 'No account found with that email address');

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
        new ApiResponse(
          200,
          { email: user.email },
          'Password reset OTP has been sent to your email'
        )
      );
  } catch (error) {
    next(error);
  }
};

// 5. Reset Password with OTP
export const resetPasswordWithOtp = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      throw new ApiError(400, 'Email, 6-digit OTP, and new password are required');
    }

    const validPassword = validatePasswordStrength(newPassword);

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) throw new ApiError(404, 'Account not found');

    if (user.otpPurpose !== 'reset' || !user.otpHash) {
      throw new ApiError(400, 'No active password reset request found');
    }

    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
      throw new ApiError(429, 'Maximum OTP attempts exceeded. Please request a new code.');
    }

    if (user.otpExpiry && user.otpExpiry < new Date()) {
      throw new ApiError(400, 'OTP has expired. Please request a new code.');
    }

    const isValid = await user.verifyHashedOtp(String(otp).trim());
    if (!isValid) {
      user.otpAttempts += 1;
      await user.save({ validateBeforeSave: false });
      throw new ApiError(400, 'Invalid 6-digit reset OTP');
    }

    user.password = validPassword;
    user.isEmailVerified = true;
    user.otpHash = null;
    user.otpExpiry = null;
    user.otpPurpose = null;
    user.otpAttempts = 0;
    await user.save();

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

    if (!email || !password) {
      throw new ApiError(400, 'Email and password are required');
    }

    const user = await User.findOne({ email }).populate({
      path: 'likedSongs',
      populate: ['artist', 'album'],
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

    // Only enforce signup OTP check for standard users with pending verification
    if (
      user.role === 'user' &&
      user.otpPurpose === 'signup' &&
      !user.isEmailVerified
    ) {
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

    const { accessToken, refreshToken } = await generateTokens(user);

    res
      .status(200)
      .cookie('accessToken', accessToken, { httpOnly: true })
      .json(
        new ApiResponse(
          200,
          { user: sanitizeUser(user), accessToken, refreshToken },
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

    if (req.file) {
      const uploadedUrl = getLocalFileUrl(req, 'avatars', req.file.filename);
      if (req.file.size > MAX_IMAGE_BYTES) {
        deleteLocalFile(uploadedUrl);
        throw new ApiError(400, 'Profile picture must be less than 2MB');
      }
      if (user.avatarUrl) deleteLocalFile(user.avatarUrl);
      user.avatarUrl = uploadedUrl;
    }

    if (name !== undefined && String(name).trim() !== '') {
      user.name = validateFullName(name);
    }

    if (email !== undefined && String(email).trim() !== '') {
      const normalizedIncoming = String(email).toLowerCase().trim();
      const currentNormalized = String(user.email || '').toLowerCase().trim();

      if (normalizedIncoming !== currentNormalized) {
        const validatedEmail = validateAllowedEmail(normalizedIncoming);
        const duplicateUser = await User.findOne({
          email: validatedEmail,
          _id: { $ne: req.user._id },
        });
        if (duplicateUser) {
          throw new ApiError(409, 'That email address is already in use');
        }
        user.email = validatedEmail;
      }
    }

    await user.save({ validateBeforeSave: false });
    await invalidateCache('admin:stats*');

    res
      .status(200)
      .json(new ApiResponse(200, sanitizeUser(user), 'Profile updated successfully'));
  } catch (error) {
    if (req.file) {
      deleteLocalFile(getLocalFileUrl(req, 'avatars', req.file.filename));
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

    const user = await User.findById(req.user._id);
    if (!user || !(await user.comparePassword(currentPassword))) {
      throw new ApiError(401, 'Current password is incorrect');
    }

    user.password = validNewPassword;
    await user.save();

    res
      .status(200)
      .json(new ApiResponse(200, null, 'Password updated successfully'));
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

    res
      .status(200)
      .clearCookie('accessToken')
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
    const incomingRefreshToken = req.body.refreshToken || req.cookies?.refreshToken;
    if (!incomingRefreshToken) {
      throw new ApiError(401, 'Refresh token not provided');
    }

    const decoded = jwt.verify(incomingRefreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded._id);

    if (!user || user.refreshToken !== incomingRefreshToken) {
      throw new ApiError(401, 'Invalid or expired refresh token');
    }

    const { accessToken, refreshToken } = await generateTokens(user);
    res
      .status(200)
      .json(new ApiResponse(200, { accessToken, refreshToken }, 'Token refreshed'));
  } catch (error) {
    next(new ApiError(401, 'Unable to verify refresh token'));
  }
};

export const getCurrentUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password -refreshToken -otpHash -otpExpiry -otpPurpose -otpAttempts')
      .populate({
        path: 'likedSongs',
        populate: ['artist', 'album'],
      })
      .populate({
        path: 'recentlyPlayed.song',
        populate: ['artist', 'album'],
      });

    res.status(200).json(new ApiResponse(200, user, 'User profile fetched'));
  } catch (error) {
    next(error);
  }
};

export const logoutUser = async (req, res, next) => {
  try {
    if (req.user) {
      await User.findByIdAndUpdate(req.user._id, { $set: { refreshToken: '' } });
    }
    res
      .status(200)
      .clearCookie('accessToken')
      .json(new ApiResponse(200, null, 'Logged out successfully'));
  } catch (error) {
    next(error);
  }
};