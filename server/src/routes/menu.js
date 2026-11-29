const express = require('express');
const MenuItem = require('../models/MenuItem');
const Brand = require('../models/Brand');
const Recipe = require('../models/Recipe');
const { protect, authorize, optionalAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { computeMenuAvailabilityMap } = require('../utils/inventoryService');
const { CURATED_FOOD_IMAGES } = require('../utils/constants');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// GET /api/menu/curated-images
router.get('/curated-images', (_req, res) => {
  res.json({ success: true, images: CURATED_FOOD_IMAGES });
});

// GET /api/menu
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { brandId, category, search, includeUnavailable } = req.query;
    const isManagerOrAdmin =
      req.user && ['kitchen_manager', 'system_admin', 'kitchen_staff'].includes(req.user.role);

    const filter = {};
    if (brandId && brandId !== 'all') {
      filter.brandId = brandId;
    }
    if (category && category !== 'all') {
      filter.category = category;
    }
    if (!(isManagerOrAdmin && includeUnavailable === 'true')) {
      filter.isAvailable = true;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
    }

    const items = await MenuItem.find(filter)
      .populate('brandId', 'name slug cuisine accentColor isActive')
      .sort({ createdAt: -1 })
      .lean();

    const activeItems = isManagerOrAdmin
      ? items
      : items.filter((item) => item.brandId && item.brandId.isActive !== false);

    const availabilityMap = await computeMenuAvailabilityMap(activeItems);

    let recipeMap = {};
    if (isManagerOrAdmin) {
      const recipes = await Recipe.find({
        menuItemId: { $in: activeItems.map((i) => i._id) },
      })
        .populate('ingredients.ingredientId', 'name unit currentStock')
        .lean();
      recipeMap = Object.fromEntries(recipes.map((r) => [String(r.menuItemId), r.ingredients]));
    }

    const enriched = activeItems.map((item) => {
      const stockInfo = availabilityMap[String(item._id)] || {
        inStock: item.isAvailable,
        maxServings: 99,
        missingIngredients: [],
      };
      return {
        ...item,
        brand: item.brandId,
        inStock: stockInfo.inStock,
        maxServings: stockInfo.maxServings,
        missingIngredients: stockInfo.missingIngredients,
        ...(isManagerOrAdmin ? { recipeIngredients: recipeMap[String(item._id)] || [] } : {}),
      };
    });

    res.json({ success: true, items: enriched });
  } catch (err) {
    next(err);
  }
});

// POST /api/menu
router.post('/', protect, authorize('kitchen_manager', 'system_admin'), async (req, res, next) => {
  try {
    const {
      brandId,
      name,
      description = '',
      category,
      price,
      imageUrl,
      prepTimeMinutes = 15,
      isVeg = true,
      isAvailable = true,
      tags = [],
      recipeIngredients = [],
    } = req.body;

    if (!brandId || !name || !category || !price || !imageUrl) {
      return next(
        new AppError('Brand, name, category, price, and image URL are required.', 400)
      );
    }

    const brand = await Brand.findById(brandId);
    if (!brand) {
      return next(new AppError('Selected brand does not exist.', 404));
    }

    const item = await MenuItem.create({
      brandId,
      name: String(name).trim(),
      description: String(description).trim(),
      category: String(category).trim(),
      price: Number(price),
      imageUrl: String(imageUrl).trim(),
      prepTimeMinutes: Number(prepTimeMinutes),
      isVeg: Boolean(isVeg),
      isAvailable: Boolean(isAvailable),
      tags: Array.isArray(tags) ? tags : [],
    });

    if (Array.isArray(recipeIngredients) && recipeIngredients.length > 0) {
      await Recipe.create({
        menuItemId: item._id,
        ingredients: recipeIngredients.map((r) => ({
          ingredientId: r.ingredientId,
          quantityRequired: Number(r.quantityRequired),
        })),
      });
    }

    await recordLog({
      level: 'info',
      category: 'inventory',
      action: `Added menu item: ${item.name}`,
      req,
      targetType: 'MenuItem',
      targetId: item._id,
      details: `Brand: ${brand.name}, Price: ₹${item.price}`,
    });

    res.status(201).json({ success: true, item });
  } catch (err) {
    next(err);
  }
});

// PUT /api/menu/:id
router.put('/:id', protect, authorize('kitchen_manager', 'system_admin'), async (req, res, next) => {
  try {
    const allowed = [
      'brandId',
      'name',
      'description',
      'category',
      'price',
      'imageUrl',
      'prepTimeMinutes',
      'isVeg',
      'isAvailable',
      'tags',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const item = await MenuItem.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!item) {
      return next(new AppError('Menu item not found.', 404));
    }

    if (Array.isArray(req.body.recipeIngredients)) {
      const cleaned = req.body.recipeIngredients
        .filter((r) => r.ingredientId && Number(r.quantityRequired) > 0)
        .map((r) => ({
          ingredientId: r.ingredientId,
          quantityRequired: Number(r.quantityRequired),
        }));

      await Recipe.findOneAndUpdate(
        { menuItemId: item._id },
        { menuItemId: item._id, ingredients: cleaned },
        { upsert: true, new: true }
      );
    }

    await recordLog({
      level: 'info',
      category: 'inventory',
      action: `Updated menu item: ${item.name}`,
      req,
      targetType: 'MenuItem',
      targetId: item._id,
    });

    res.json({ success: true, item });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/menu/:id
router.delete('/:id', protect, authorize('kitchen_manager', 'system_admin'), async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) {
      return next(new AppError('Menu item not found.', 404));
    }
    await Recipe.deleteOne({ menuItemId: item._id });

    await recordLog({
      level: 'warning',
      category: 'inventory',
      action: `Deleted menu item: ${item.name}`,
      req,
      targetType: 'MenuItem',
      targetId: item._id,
    });

    res.json({ success: true, message: 'Menu item removed.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
