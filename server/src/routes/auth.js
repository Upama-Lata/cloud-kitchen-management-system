const express = require('express');
const bcrypt = require('bcryptjs');
const { User, ROLES } = require('../models/User');
const { signToken, protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, phone = '', address = '' } = req.body;

    if (!name || !email || !password) {
      return next(new AppError('Name, email, and password are required.', 400));
    }
    if (String(password).length < 6) {
      return next(new AppError('Password must be at least 6 characters long.', 400));
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Self-registration always assigns customer role for security
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'customer',
      phone: String(phone).trim(),
      address: String(address).trim(),
      lastLoginAt: new Date(),
    });

    const token = signToken(user);

    await recordLog({
      level: 'info',
      category: 'auth',
      action: 'New customer registered',
      req,
      actor: user,
      targetType: 'User',
      targetId: user._id,
    });

    res.status(201).json({
      success: true,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return next(new AppError('Email and password are required.', 400));
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      await recordLog({
        level: 'security',
        category: 'auth',
        action: 'Failed login for unknown email',
        req,
        details: `Email: ${normalizedEmail}`,
        isSecurityAlert: true,
      });
      return next(new AppError('Invalid email or password.', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Your account is deactivated. Contact System Admin.', 403));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      await user.save();

      await recordLog({
        level: user.failedLoginAttempts >= 3 ? 'security' : 'warning',
        category: 'auth',
        action: 'Failed login password mismatch',
        req,
        actor: user,
        details: `Failed attempts: ${user.failedLoginAttempts}`,
        isSecurityAlert: user.failedLoginAttempts >= 3,
      });

      return next(new AppError('Invalid email or password.', 401));
    }

    user.failedLoginAttempts = 0;
    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);

    await recordLog({
      level: 'info',
      category: 'auth',
      action: 'User logged in',
      req,
      actor: user,
    });

    res.json({
      success: true,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/demo-login
router.post('/demo-login', (req, res) => res.status(403).json({ success: false, message: "Demo one-click login is disabled for security." }));
router.post('/demo-login-disabled', async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!role || !ROLES.includes(role)) {
      return next(new AppError('Valid demo role is required.', 400));
    }

    const user = await User.findOne({ role, isDemoAccount: true }).sort({ createdAt: 1 });
    if (!user) {
      return next(
        new AppError(
          'Demo accounts are not loaded yet. Click "Load Demo Data" first.',
          404
        )
      );
    }

    if (!user.isActive) {
      return next(new AppError('This demo account is currently deactivated.', 403));
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);

    await recordLog({
      level: 'info',
      category: 'auth',
      action: `One-click demo login (${role})`,
      req,
      actor: user,
    });

    res.json({
      success: true,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({
    success: true,
    user: req.user.toJSON(),
  });
});

// POST /api/auth/logout
router.post('/logout', protect, async (req, res) => {
  await recordLog({
    level: 'info',
    category: 'auth',
    action: 'User logged out',
    req,
  });

  res.json({ success: true, message: 'Logged out successfully.' });
});

module.exports = router;
