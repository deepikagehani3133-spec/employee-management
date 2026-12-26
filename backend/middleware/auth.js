// Auth & RBAC middleware.
//   - requireAuth: verifies JWT, loads user, resolves role permissions from DB
//     (with safe defaults), and attaches `req.user = { id, email, role, permissions }`.
//   - requirePermission(...perms): allows access if the user has ANY of the
//     listed permissions (or wildcard '*').
//   - requireRole(...allowedRoles): retained for compatibility.
//   - loginLimiter: 5 attempts per 15 minutes per IP on POST /login.
const rateLimit = require('express-rate-limit');
const { verify } = require('../utils/jwt');
const userRepo = require('../repositories/userRepository');
const roleService = require('../services/roleService');
const { hasPermission } = require('../config/permissions');
const AppError = require('../utils/AppError');

const requireAuth = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(AppError.unauthorized('Missing or malformed Authorization header'));
  }
  const token = header.slice('Bearer '.length).trim();

  let decoded;
  try {
    decoded = verify(token);
  } catch (_err) {
    return next(AppError.unauthorized('Invalid or expired token'));
  }

  if (!decoded?.sub) {
    return next(AppError.unauthorized('Invalid token payload'));
  }

  const user = await userRepo.findById(decoded.sub);
  if (!user) {
    return next(AppError.unauthorized('User no longer exists'));
  }
  if (user.isActive === false) {
    return next(AppError.unauthorized('Account has been deactivated'));
  }

  const role = String(user.role || 'EMPLOYEE').toUpperCase().trim();
  const permissions = await roleService.getPermissionsForRole(role);

  req.user = {
    id: user._id.toString(),
    email: user.email,
    role,
    permissions,
  };
  return next();
};

const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(AppError.forbidden('Access denied: insufficient permissions'));
    }
    return next();
  };
};

const requirePermission = (...requiredPermissions) => {
  return (req, res, next) => {
    if (!req.user || !hasPermission(req.user.permissions, requiredPermissions)) {
      return next(AppError.forbidden('Access denied: insufficient permissions'));
    }
    return next();
  };
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many login attempts, try again later',
    },
  },
});

module.exports = { requireAuth, requireRole, requirePermission, loginLimiter };
