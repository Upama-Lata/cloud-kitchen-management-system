const jwt = require('jsonwebtoken');
const { User } = require('../models/User');
const { AppError } = require('./errorHandler');
const { recordLog } = require('../utils/logger');

function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production.');
  }
  return 'ckms_local_dev_secret_change_in_prod';
}

function signToken(user) {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function protect(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, getJwtSecret());

    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new AppError('Account no longer exists.', 401));
    }

    if (!user.isActive) {
      await recordLog({
        level: 'security',
        category: 'auth',
        action: 'Blocked inactive account access attempt',
        req,
        actor: user,
        isSecurityAlert: true,
      });
      return next(new AppError('Your account has been deactivated. Contact System Admin.', 403));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id);
      if (user && user.isActive) {
        req.user = user;
      }
    }
  } catch (_err) {
    // Ignore invalid optional tokens
  }
  next();
}

function authorize(...allowedRoles) {
  return async (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      await recordLog({
        level: 'security',
        category: 'auth',
        action: `Unauthorized role access attempt to ${req.method} ${req.originalUrl}`,
        req,
        details: `Required: [${allowedRoles.join(', ')}], Actual: ${req.user.role}`,
        isSecurityAlert: true,
      });
      return next(
        new AppError('You do not have permission to perform this action.', 403)
      );
    }
    next();
  };
}

module.exports = {
  signToken,
  protect,
  optionalAuth,
  authorize,
};
