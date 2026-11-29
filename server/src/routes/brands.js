const express = require('express');
const Brand = require('../models/Brand');
const { protect, authorize, optionalAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// GET /api/brands
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const isPrivileged =
      req.user && ['kitchen_manager', 'system_admin'].includes(req.user.role);
    const filter = isPrivileged && req.query.includeInactive === 'true' ? {} : { isActive: true };
    const brands = await Brand.find(filter).sort({ name: 1 }).lean();
    res.json({ success: true, brands });
  } catch (err) {
    next(err);
  }
});

// POST /api/brands
router.post('/', protect, authorize('kitchen_manager', 'system_admin'), async (req, res, next) => {
  try {
    const { name, cuisine, description = '', accentColor = '#f95d32', bannerImageUrl = '' } = req.body;
    if (!name || !cuisine) {
      return next(new AppError('Brand name and cuisine are required.', 400));
    }

    const slug = String(name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const brand = await Brand.create({
      name: String(name).trim(),
      slug,
      cuisine: String(cuisine).trim(),
      description: String(description).trim(),
      accentColor,
      bannerImageUrl,
    });

    await recordLog({
      level: 'info',
      category: 'admin',
      action: `Created virtual brand: ${brand.name}`,
      req,
      targetType: 'Brand',
      targetId: brand._id,
    });

    res.status(201).json({ success: true, brand });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/brands/:id
router.patch('/:id', protect, authorize('kitchen_manager', 'system_admin'), async (req, res, next) => {
  try {
    const allowed = ['name', 'cuisine', 'description', 'accentColor', 'bannerImageUrl', 'isActive'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const brand = await Brand.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!brand) {
      return next(new AppError('Brand not found.', 404));
    }

    res.json({ success: true, brand });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
