import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';
import ApiError from '../utils/ApiError.js';
import { USER_SENSITIVE_EXCLUSION } from '../utils/serializers.js';

export const isAdminPortalRequest = (req) => {
  return (
    req.header('x-app-portal')?.toLowerCase() === 'admin' ||
    req.baseUrl?.startsWith('/api/admin')
  );
};

// Always prioritize Authorization: Bearer header over cookies; isolate Admin vs Client cookies
const extractToken = (req) => {
  const authHeader = req.header('Authorization');
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1].trim()) {
      return match[1].trim();
    }
  }

  if (isAdminPortalRequest(req)) {
    return req.cookies?.adminAccessToken || null;
  }

  return req.cookies?.accessToken || null;
};

// Strict JWT verification for protected routes
export const verifyJWT = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new ApiError(401, 'Unauthorized: Authentication token is required');
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    });
    const user = await User.findById(decoded._id).select(USER_SENSITIVE_EXCLUSION);

    if (!user || !user.isActive) {
      throw new ApiError(401, 'Invalid token or account has been suspended');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }
    if (
      error?.name === 'JsonWebTokenError' ||
      error?.name === 'TokenExpiredError' ||
      error?.name === 'NotBeforeError'
    ) {
      return next(
        new ApiError(401, 'Invalid or expired access token. Please sign in again.')
      );
    }
    return next(error);
  }
};

// Optional JWT parser for endpoints that support both guests and registered users (e.g., Play History, Logout)
export const optionalVerifyJWT = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    });
    const user = await User.findById(decoded._id).select(USER_SENSITIVE_EXCLUSION);
    req.user = user && user.isActive ? user : null;
  } catch {
    req.user = null;
  }
  next();
};

// RBAC: Allows both 'admin' and 'superadmin' roles
export const verifyAdminOrSuperAdmin = (req, res, next) => {
  if (!req.user || !['admin', 'superadmin'].includes(req.user.role)) {
    return next(
      new ApiError(403, 'Forbidden: Admin or Super Admin privileges required')
    );
  }
  next();
};

// RBAC: Strictly restricts sensitive routes (DELETE & Role Management) to 'superadmin'
export const verifySuperAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'superadmin') {
    return next(
      new ApiError(
        403,
        'Forbidden: Only Super Admin is authorized to perform this action'
      )
    );
  }
  next();
};