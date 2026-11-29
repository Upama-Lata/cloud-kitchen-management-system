const express = require('express');
const Ingredient = require('../models/Ingredient');
const Recipe = require('../models/Recipe');
const InventoryTransaction = require('../models/InventoryTransaction');
const { protect, authorize } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// GET /api/inventory
router.get(
  '/',
  protect,
  authorize('kitchen_manager', 'kitchen_staff', 'system_admin'),
  async (_req, res, next) => {
    try {
      const ingredients = await Ingredient.find().sort({ name: 1 });
      const formatted = ingredients
        .map((ing) => ing.toJSON())
        .sort((a, b) => Number(b.isLowStock) - Number(a.isLowStock));

      const lowStockItems = formatted.filter((i) => i.isLowStock);

      res.json({
        success: true,
        ingredients: formatted,
        lowStockCount: lowStockItems.length,
        lowStockItems,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/inventory
router.post('/', protect, authorize('kitchen_manager', 'system_admin'), async (req, res, next) => {
  try {
    const {
      name,
      sku,
      category = 'Pantry',
      currentStock = 0,
      unit = 'kg',
      minThreshold = 5,
      costPerUnit = 0,
    } = req.body;

    if (!name || !sku) {
      return next(new AppError('Ingredient name and SKU are required.', 400));
    }

    const ingredient = await Ingredient.create({
      name: String(name).trim(),
      sku: String(sku).trim().toUpperCase(),
      category: String(category).trim(),
      currentStock: Number(currentStock),
      unit,
      minThreshold: Number(minThreshold),
      costPerUnit: Number(costPerUnit),
    });

    if (Number(currentStock) > 0) {
      await InventoryTransaction.create({
        ingredientId: ingredient._id,
        type: 'restock',
        quantityChange: Number(currentStock),
        previousStock: 0,
        newStock: Number(currentStock),
        performedBy: req.user._id,
        notes: 'Initial inventory entry',
      });
    }

    await recordLog({
      level: 'info',
      category: 'inventory',
      action: `Created ingredient: ${ingredient.name}`,
      req,
      targetType: 'Ingredient',
      targetId: ingredient._id,
    });

    res.status(201).json({ success: true, ingredient: ingredient.toJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/inventory/:id/restock
router.post(
  '/:id/restock',
  protect,
  authorize('kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const quantity = Number(req.body.quantity);
      const notes = String(req.body.notes || 'Manager restock').trim();

      if (!Number.isFinite(quantity) || quantity <= 0) {
        return next(new AppError('Restock quantity must be a positive number.', 400));
      }

      const ingredient = await Ingredient.findById(req.params.id);
      if (!ingredient) {
        return next(new AppError('Ingredient not found.', 404));
      }

      const previousStock = ingredient.currentStock;
      ingredient.currentStock = Number((previousStock + quantity).toFixed(4));
      ingredient.lastRestockedAt = new Date();
      await ingredient.save();

      await InventoryTransaction.create({
        ingredientId: ingredient._id,
        type: 'restock',
        quantityChange: quantity,
        previousStock,
        newStock: ingredient.currentStock,
        performedBy: req.user._id,
        notes,
      });

      await recordLog({
        level: 'info',
        category: 'inventory',
        action: `Restocked ${ingredient.name} (+${quantity} ${ingredient.unit})`,
        req,
        targetType: 'Ingredient',
        targetId: ingredient._id,
      });

      res.json({ success: true, ingredient: ingredient.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/inventory/:id/usage
router.post(
  '/:id/usage',
  protect,
  authorize('kitchen_staff', 'kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const quantity = Number(req.body.quantity);
      const notes = String(req.body.notes || 'Kitchen prep usage').trim();

      if (!Number.isFinite(quantity) || quantity <= 0) {
        return next(new AppError('Usage quantity must be a positive number.', 400));
      }

      const updated = await Ingredient.findOneAndUpdate(
        { _id: req.params.id, currentStock: { $gte: quantity } },
        { $inc: { currentStock: -quantity } },
        { new: true }
      );

      if (!updated) {
        const existing = await Ingredient.findById(req.params.id);
        if (!existing) {
          return next(new AppError('Ingredient not found.', 404));
        }
        return next(
          new AppError(
            `Cannot deduct ${quantity} ${existing.unit}. Only ${existing.currentStock} ${existing.unit} available.`,
            400
          )
        );
      }

      const newStock = Number(updated.currentStock.toFixed(4));
      const previousStock = Number((newStock + quantity).toFixed(4));
      if (newStock !== updated.currentStock) {
        updated.currentStock = newStock;
        await updated.save();
      }

      await InventoryTransaction.create({
        ingredientId: updated._id,
        type: 'manual_usage',
        quantityChange: -quantity,
        previousStock,
        newStock,
        performedBy: req.user._id,
        notes,
      });

      if (newStock <= updated.minThreshold) {
        await recordLog({
          level: 'warning',
          category: 'inventory',
          action: `Low stock alert: ${updated.name} (${newStock} ${updated.unit} remaining)`,
          req,
          targetType: 'Ingredient',
          targetId: updated._id,
        });
      }

      res.json({ success: true, ingredient: updated.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/inventory/transactions
router.get(
  '/transactions',
  protect,
  authorize('kitchen_manager', 'kitchen_staff', 'system_admin'),
  async (_req, res, next) => {
    try {
      const transactions = await InventoryTransaction.find()
        .populate('ingredientId', 'name unit sku')
        .populate('performedBy', 'name role')
        .populate('referenceOrderId', 'orderNumber')
        .sort({ createdAt: -1 })
        .limit(80)
        .lean();

      res.json({ success: true, transactions });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/inventory/recipes
router.get(
  '/recipes',
  protect,
  authorize('kitchen_manager', 'kitchen_staff', 'system_admin'),
  async (_req, res, next) => {
    try {
      const recipes = await Recipe.find()
        .populate('menuItemId', 'name category')
        .populate('ingredients.ingredientId', 'name unit currentStock minThreshold')
        .lean();
      res.json({ success: true, recipes });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/inventory/recipes/:menuItemId
router.put(
  '/recipes/:menuItemId',
  protect,
  authorize('kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const { ingredients = [], notes = '' } = req.body;
      const cleaned = ingredients
        .filter((i) => i.ingredientId && Number(i.quantityRequired) > 0)
        .map((i) => ({
          ingredientId: i.ingredientId,
          quantityRequired: Number(i.quantityRequired),
        }));

      const recipe = await Recipe.findOneAndUpdate(
        { menuItemId: req.params.menuItemId },
        { menuItemId: req.params.menuItemId, ingredients: cleaned, notes },
        { upsert: true, new: true }
      ).populate('ingredients.ingredientId', 'name unit currentStock');

      res.json({ success: true, recipe });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
