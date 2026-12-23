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

// General browsing ceiling across /api routes (skipped in development and on routes with dedicated limiters/auth checks)
const GLOBAL_SKIP_PREFIXES = ['/health', '/songs/stream/', '/auth/'];

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    process.env.NODE_ENV === 'development' ||
    GLOBAL_SKIP_PREFIXES.some(
      (prefix) => req.path === prefix || req.path.startsWith(prefix)
    ),
  handler: buildRateLimitResponse(
    'Too many API requests from this IP. Please slow down and try again shortly.'
  ),
});

// Dedicated rate limiter for token refresh endpoints
export const refreshRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildRateLimitResponse(
    'Too many session refresh attempts. Please wait a few minutes and sign in again.'
  ),
});

// Prevent spam writes / Redis invalidation floods on play history recording
export const historyWriteRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildRateLimitResponse(
    'Too many stream history updates from this IP. Please try again later.'
  ),
});

// Generous cap on audio stream endpoint requests (supports seeking ranges)
export const streamRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  handler: buildRateLimitResponse(
    'Too many stream requests from this IP. Please wait a moment.'
  ),
});