import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';
import ApiError from '../utils/ApiError.js';

const extractToken = (req) => {
  return (
    req.cookies?.accessToken ||
    req.header('Authorization')?.replace('Bearer ', '') ||
    null
  );
};

// Strict JWT verification for protected routes
export const verifyJWT = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new ApiError(401, 'Unauthorized: Authentication token is required');
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded._id).select('-password');

    if (!user || !user.isActive) {
      throw new ApiError(401, 'Invalid token or account has been suspended');
    }

    req.user = user;
    next();
  } catch (error) {
    next(new ApiError(401, error.message || 'Invalid or expired access token'));
  }
};

// Optional JWT parser for endpoints that support both guests and registered users (e.g., Play History)
export const optionalVerifyJWT = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded._id).select('-password');
    req.user = user && user.isActive ? user : null;
  } catch (error) {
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