const express = require('express');
const { User } = require('../models/User');
const Brand = require('../models/Brand');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const { optionalAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { seedDatabase } = require('../utils/seedData');

const router = express.Router();

// GET /api/seed/status
router.get('/status', async (_req, res, next) => {
  try {
    const [users, brands, menuItems, orders] = await Promise.all([
      User.countDocuments(),
      Brand.countDocuments(),
      MenuItem.countDocuments(),
      Order.countDocuments(),
    ]);
    res.json({
      success: true,
      isSeeded: users > 0 && brands > 0,
      counts: { users, brands, menuItems, orders },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/seed
router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const forceReset = Boolean(req.body?.forceReset);
    const seedSecret = process.env.DEMO_SEED_SECRET || 'ckms_demo_2026';
    const providedSecret = req.headers['x-demo-seed-key'];

    const [usersCount, brandsCount] = await Promise.all([
      User.countDocuments(),
      Brand.countDocuments(),
    ]);
    const isDatabaseEmpty = usersCount === 0 && brandsCount === 0;
    const isAuthorizedAdmin = req.user && req.user.role === 'system_admin';
    const hasValidSecret = Boolean(providedSecret && providedSecret === seedSecret);

    // Restrict seeding to either initial empty DB bootstrap or authorized admin/demo-key
    if (!isDatabaseEmpty && !isAuthorizedAdmin && !hasValidSecret) {
      return next(
        new AppError(
          'Demo data is already loaded. Only an authorized System Admin can reset demo data.',
          403
        )
      );
    }

    if (!isDatabaseEmpty && !forceReset) {
      return res.status(409).json({
        success: false,
        alreadySeeded: true,
        message: 'Demo data is already loaded. Duplicate seeding prevented.',
      });
    }

    if (forceReset && !isAuthorizedAdmin && !hasValidSecret) {
      return next(
        new AppError('System Admin authorization required to reset demo data.', 403)
      );
    }

    const result = await seedDatabase({
      forceReset,
      triggeredBy: req.user || null,
    });

    res.status(201).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
