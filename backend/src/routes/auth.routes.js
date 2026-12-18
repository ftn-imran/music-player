import { Router } from 'express';
import {
  registerUser,
  verifySignupOtp,
  resendOtp,
  forgotPassword,
  resetPasswordWithOtp,
  loginUser,
  updateUserProfile,
  changeUserPassword,
  deleteUserAccount,
  refreshAccessToken,
  getCurrentUser,
  logoutUser,
} from '../controllers/auth.controller.js';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { uploadMedia } from '../middlewares/upload.middleware.js';
import { authRateLimiter, otpRateLimiter } from '../middlewares/rateLimit.middleware.js';

const router = Router();

// Public Auth Routes Protected with IP-Based Rate Limiting
router.post('/register', authRateLimiter, registerUser);
router.post('/login', authRateLimiter, loginUser);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/verify-otp', otpRateLimiter, verifySignupOtp);
router.post('/resend-otp', otpRateLimiter, resendOtp);
router.post('/reset-password', otpRateLimiter, resetPasswordWithOtp);
router.post('/refresh-token', refreshAccessToken);

// Authenticated User Account Routes
router.get('/me', verifyJWT, getCurrentUser);
router.put('/profile', verifyJWT, uploadMedia.single('avatar'), updateUserProfile);
router.put('/change-password', verifyJWT, changeUserPassword);
router.delete('/account', verifyJWT, deleteUserAccount);
router.post('/logout', verifyJWT, logoutUser);

export default router;