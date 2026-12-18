import rateLimit from 'express-rate-limit';

const buildRateLimitResponse = (message) => (req, res) => {
  res.status(429).json({
    success: false,
    statusCode: 429,
    message,
  });
};

// Strict IP-based rate limiter for Sign In, Sign Up, and Forgot Password
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // Max 15 requests per IP per 15-minute window
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildRateLimitResponse(
    'Too many authentication attempts from this IP. Please try again after 15 minutes.'
  ),
});

// Tighter IP-based rate limiter for Verify OTP and Resend OTP endpoints
export const otpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10, // Max 10 OTP attempts per IP per 10 minutes
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildRateLimitResponse(
    'Too many OTP requests from this IP. Please wait 10 minutes before trying again.'
  ),
});