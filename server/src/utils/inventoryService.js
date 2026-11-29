const Ingredient = require('../models/Ingredient');
const Recipe = require('../models/Recipe');
const Order = require('../models/Order');
const InventoryTransaction = require('../models/InventoryTransaction');
const { AppError } = require('../middleware/errorHandler');

/**
 * Aggregate total ingredient quantities required for a list of order items.
 */
async function aggregateOrderIngredientRequirements(orderItems) {
  const menuItemIds = [...new Set(orderItems.map((i) => String(i.menuItemId)))];
  const recipes = await Recipe.find({ menuItemId: { $in: menuItemIds } }).lean();

  const recipeMap = new Map();
  for (const recipe of recipes) {
    recipeMap.set(String(recipe.menuItemId), recipe);
  }

  const requiredMap = new Map();
  for (const item of orderItems) {
    const recipe = recipeMap.get(String(item.menuItemId));
    if (!recipe || !recipe.ingredients?.length) {
      continue;
    }
    for (const entry of recipe.ingredients) {
      const ingId = String(entry.ingredientId);
      const totalNeeded = Number((entry.quantityRequired * item.quantity).toFixed(4));
      requiredMap.set(ingId, Number(((requiredMap.get(ingId) || 0) + totalNeeded).toFixed(4)));
    }
  }

  return requiredMap;
}

/**
 * Validate whether sufficient stock exists for all items in an order.
 */
async function validateStockForItems(orderItems) {
  const requiredMap = await aggregateOrderIngredientRequirements(orderItems);
  if (requiredMap.size === 0) {
    return { available: true, insufficient: [], requiredMap };
  }

  const ingredientIds = [...requiredMap.keys()];
  const ingredients = await Ingredient.find({ _id: { $in: ingredientIds } }).lean();
  const ingById = new Map(ingredients.map((i) => [String(i._id), i]));

  const insufficient = [];
  for (const [ingId, needed] of requiredMap.entries()) {
    const ing = ingById.get(ingId);
    if (!ing) {
      insufficient.push({
        ingredientId: ingId,
        name: 'Missing Ingredient Record',
        required: needed,
        available: 0,
        unit: '',
      });
      continue;
    }
    if (ing.currentStock < needed) {
      insufficient.push({
        ingredientId: ingId,
        name: ing.name,
        required: needed,
        available: Number(ing.currentStock.toFixed(3)),
        unit: ing.unit,
      });
    }
  }

  return {
    available: insufficient.length === 0,
    insufficient,
    requiredMap,
  };
}

/**
 * Compute live stock availability for each menu item based on its recipe.
 */
async function computeMenuAvailabilityMap(menuItems) {
  const menuItemIds = menuItems.map((m) => m._id);
  const recipes = await Recipe.find({ menuItemId: { $in: menuItemIds } })
    .populate('ingredients.ingredientId', 'name currentStock unit minThreshold')
    .lean();

  const recipeByMenu = new Map(recipes.map((r) => [String(r.menuItemId), r]));
  const result = {};

  for (const item of menuItems) {
    const id = String(item._id);
    const recipe = recipeByMenu.get(id);
    if (!recipe || !recipe.ingredients?.length) {
      result[id] = { inStock: item.isAvailable, maxServings: item.isAvailable ? 99 : 0, missingIngredients: [] };
      continue;
    }

    let minServings = Infinity;
    const missingIngredients = [];
    for (const reqIng of recipe.ingredients) {
      const ing = reqIng.ingredientId;
      if (!ing) {
        minServings = 0;
        missingIngredients.push('Unlinked ingredient');
        continue;
      }
      const possible = Math.floor(ing.currentStock / reqIng.quantityRequired);
      if (possible < minServings) {
        minServings = possible;
      }
      if (possible < 1) {
        missingIngredients.push(ing.name);
      }
    }

    const maxServings = Number.isFinite(minServings) ? Math.max(0, minServings) : 0;
    result[id] = {
      inStock: Boolean(item.isAvailable && maxServings >= 1),
      maxServings,
      missingIngredients,
    };
  }

  return result;
}

/**
 * Atomically deduct ingredients when a paid order enters preparation.
 * Guards against duplicate deduction using conditional Order update & atomic stock checks.
 */
async function deductInventoryForOrder(orderId, performedByUserId) {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (order.paymentStatus !== 'paid') {
    throw new AppError('Cannot deduct inventory for an unpaid order.', 400);
  }
  if (order.inventoryDeducted) {
    return { alreadyDeducted: true, transactions: [] };
  }

  const requiredMap = await aggregateOrderIngredientRequirements(order.items);

  // Claim deduction lock on order first to prevent race-condition duplicate deductions
  const lockedOrder = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: 'paid', inventoryDeducted: false },
    { $set: { inventoryDeducted: true } },
    { new: true }
  );

  if (!lockedOrder) {
    return { alreadyDeducted: true, transactions: [] };
  }

  const deductedList = [];
  try {
    for (const [ingId, needed] of requiredMap.entries()) {
      const updatedIng = await Ingredient.findOneAndUpdate(
        { _id: ingId, currentStock: { $gte: needed } },
        { $inc: { currentStock: -needed } },
        { new: true }
      );

      if (!updatedIng) {
        const currentIng = await Ingredient.findById(ingId).lean();
        throw new AppError(
          `Insufficient stock for ${currentIng ? currentIng.name : 'ingredient'} (needed ${needed} ${currentIng?.unit || ''}).`,
          409
        );
      }

      const previousStock = Number((updatedIng.currentStock + needed).toFixed(4));
      const newStock = Number(updatedIng.currentStock.toFixed(4));
      if (newStock !== updatedIng.currentStock) {
        updatedIng.currentStock = newStock;
        await updatedIng.save();
      }

      deductedList.push({
        ingredientId: ingId,
        needed,
        previousStock,
        newStock,
      });
    }

    const txDocs = deductedList.map((d) => ({
      ingredientId: d.ingredientId,
      type: 'order_deduction',
      quantityChange: -d.needed,
      previousStock: d.previousStock,
      newStock: d.newStock,
      referenceOrderId: order._id,
      performedBy: performedByUserId || null,
      notes: `Auto-deducted for Order ${order.orderNumber} entering preparation`,
    }));

    const transactions = txDocs.length ? await InventoryTransaction.insertMany(txDocs) : [];
    return { alreadyDeducted: false, transactions };
  } catch (err) {
    // Rollback partial deductions and release lock on failure
    for (const d of deductedList) {
      await Ingredient.findByIdAndUpdate(d.ingredientId, {
        $inc: { currentStock: d.needed },
      });
    }
    await Order.findByIdAndUpdate(order._id, {
      $set: { inventoryDeducted: false },
    });
    throw err;
  }
}

/**
 * Restore previously deducted stock when an eligible order is cancelled.
 * Prevents duplicate restoration with atomic conditional update.
 */
async function restoreInventoryForOrder(orderId, performedByUserId, reason = 'Order cancelled') {
  const lockedOrder = await Order.findOneAndUpdate(
    { _id: orderId, inventoryDeducted: true, inventoryRestored: false },
    { $set: { inventoryRestored: true } },
    { new: true }
  );

  if (!lockedOrder) {
    return { restored: false, transactions: [] };
  }

  const deductionTxs = await InventoryTransaction.find({
    referenceOrderId: orderId,
    type: 'order_deduction',
  }).lean();

  const restoreList = [];
  if (deductionTxs.length > 0) {
    for (const tx of deductionTxs) {
      restoreList.push({
        ingredientId: tx.ingredientId,
        qty: Math.abs(tx.quantityChange),
      });
    }
  } else {
    const requiredMap = await aggregateOrderIngredientRequirements(lockedOrder.items);
    for (const [ingId, qty] of requiredMap.entries()) {
      restoreList.push({ ingredientId: ingId, qty });
    }
  }

  const txDocs = [];
  for (const item of restoreList) {
    const updatedIng = await Ingredient.findByIdAndUpdate(
      item.ingredientId,
      { $inc: { currentStock: item.qty } },
      { new: true }
    );
    if (updatedIng) {
      const newStock = Number(updatedIng.currentStock.toFixed(4));
      const previousStock = Number((newStock - item.qty).toFixed(4));
      txDocs.push({
        ingredientId: item.ingredientId,
        type: 'cancellation_restore',
        quantityChange: item.qty,
        previousStock,
        newStock,
        referenceOrderId: orderId,
        performedBy: performedByUserId || null,
        notes: `Stock restored (${reason}) for Order ${lockedOrder.orderNumber}`,
      });
    }
  }

  const transactions = txDocs.length ? await InventoryTransaction.insertMany(txDocs) : [];
  return { restored: true, transactions };
}

module.exports = {
  aggregateOrderIngredientRequirements,
  validateStockForItems,
  computeMenuAvailabilityMap,
  deductInventoryForOrder,
  restoreInventoryForOrder,
};
