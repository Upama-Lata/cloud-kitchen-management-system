const express = require('express');
const { User, ROLES } = require('../models/User');
const Order = require('../models/Order');
const Brand = require('../models/Brand');
const MenuItem = require('../models/MenuItem');
const Ingredient = require('../models/Ingredient');
const SystemLog = require('../models/SystemLog');
const { protect, authorize } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// GET /api/admin/users
router.get('/users', protect, authorize('system_admin'), async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, users: users.map((u) => u.toJSON()), roles: ROLES });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id
router.patch('/users/:id', protect, authorize('system_admin'), async (req, res, next) => {
  try {
    const { role, isActive } = req.body;
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return next(new AppError('User not found.', 404));
    }

    if (String(targetUser._id) === String(req.user._id)) {
      if (isActive === false) {
        return next(new AppError('You cannot deactivate your own admin account.', 400));
      }
      if (role && role !== 'system_admin') {
        return next(new AppError('You cannot remove your own System Admin role.', 400));
      }
    }

    if (role !== undefined) {
      if (!ROLES.includes(role)) {
        return next(new AppError('Invalid role selected.', 400));
      }
      targetUser.role = role;
    }

    if (isActive !== undefined) {
      targetUser.isActive = Boolean(isActive);
    }

    await targetUser.save();

    await recordLog({
      level: 'security',
      category: 'admin',
      action: `Admin updated user ${targetUser.email}`,
      req,
      targetType: 'User',
      targetId: targetUser._id,
      details: `Role: ${targetUser.role}, Active: ${targetUser.isActive}`,
    });

    res.json({ success: true, user: targetUser.toJSON() });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/logs
router.get('/logs', protect, authorize('system_admin'), async (req, res, next) => {
  try {
    const { level, category, securityOnly } = req.query;
    const filter = {};
    if (level && level !== 'all') {
      filter.level = level;
    }
    if (category && category !== 'all') {
      filter.category = category;
    }
    if (securityOnly === 'true') {
      filter.isSecurityAlert = true;
    }

    const logs = await SystemLog.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/stats
router.get('/stats', protect, authorize('system_admin'), async (_req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      totalBrands,
      totalMenuItems,
      totalIngredients,
      totalOrders,
      totalLogs,
      securityAlertsCount,
      usersByRoleAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      Brand.countDocuments(),
      MenuItem.countDocuments(),
      Ingredient.countDocuments(),
      Order.countDocuments(),
      SystemLog.countDocuments(),
      SystemLog.countDocuments({ isSecurityAlert: true }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ]);

    const usersByRole = usersByRoleAgg.map((r) => ({
      role: r._id,
      label: r._id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      count: r.count,
    }));

    res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        totalBrands,
        totalMenuItems,
        totalIngredients,
        totalOrders,
        totalLogs,
        securityAlertsCount,
        usersByRole,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
