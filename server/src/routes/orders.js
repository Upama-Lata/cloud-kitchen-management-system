const express = require('express');
const crypto = require('crypto');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Payment = require('../models/Payment');
const Delivery = require('../models/Delivery');
const { protect, authorize } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { GST_RATE, PACKAGING_FEE } = require('../utils/constants');
const {
  validateStockForItems,
  restoreInventoryForOrder,
} = require('../utils/inventoryService');
const { recordLog } = require('../utils/logger');

const router = express.Router();

function generateOrderNumber() {
  const rand = crypto.randomInt(1000, 9999);
  const ts = String(Date.now()).slice(-4);
  return `KP-${new Date().getFullYear()}-${ts}${rand}`;
}

// POST /api/orders
router.post('/', protect, authorize('customer', 'system_admin'), async (req, res, next) => {
  try {
    const {
      items,
      specialInstructions = '',
      deliveryAddress,
      idempotencyKey,
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return next(new AppError('Your cart is empty. Add items before placing an order.', 400));
    }

    const resolvedAddress = String(deliveryAddress || req.user.address || '').trim();
    if (!resolvedAddress) {
      return next(new AppError('Please provide a delivery address.', 400));
    }

    // Prevent duplicate order submission with same idempotencyKey
    if (idempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey });
      if (existingOrder) {
        return res.status(200).json({
          success: true,
          duplicatePrevented: true,
          order: existingOrder,
        });
      }
    }

    const menuIds = items.map((i) => i.menuItemId);
    const dbItems = await MenuItem.find({ _id: { $in: menuIds } })
      .populate('brandId', 'name isActive')
      .lean();
    const dbMap = new Map(dbItems.map((m) => [String(m._id), m]));

    const orderItems = [];
    for (const reqItem of items) {
      const qty = Number(reqItem.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        return next(new AppError('Item quantity must be a positive integer.', 400));
      }

      const menuDoc = dbMap.get(String(reqItem.menuItemId));
      if (!menuDoc) {
        return next(new AppError('One or more selected menu items no longer exist.', 404));
      }
      if (!menuDoc.isAvailable || !menuDoc.brandId?.isActive) {
        return next(
          new AppError(`${menuDoc.name} is currently unavailable.`, 400)
        );
      }

      orderItems.push({
        menuItemId: menuDoc._id,
        brandId: menuDoc.brandId._id,
        brandName: menuDoc.brandId.name,
        name: menuDoc.name,
        price: menuDoc.price,
        quantity: qty,
        imageUrl: menuDoc.imageUrl,
        prepTimeMinutes: menuDoc.prepTimeMinutes,
        customization: String(reqItem.customization || '').trim(),
      });
    }

    // Check ingredient stock across the entire multi-brand order
    const stockCheck = await validateStockForItems(orderItems);
    if (!stockCheck.available) {
      const missingDesc = stockCheck.insufficient
        .map((m) => `${m.name} (need ${m.required} ${m.unit}, have ${m.available} ${m.unit})`)
        .join('; ');
      return next(
        new AppError(
          `Insufficient kitchen stock to fulfill order: ${missingDesc}`,
          409
        )
      );
    }

    const subtotal = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const gstAmount = Math.round(subtotal * GST_RATE);
    const packagingFee = PACKAGING_FEE;
    const grandTotal = subtotal + gstAmount + packagingFee;
    const maxPrep = Math.max(...orderItems.map((i) => i.prepTimeMinutes || 15));

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      customerId: req.user._id,
      customerName: req.user.name,
      items: orderItems,
      specialInstructions: String(specialInstructions).trim(),
      deliveryAddress: resolvedAddress,
      billing: {
        subtotal,
        gstRate: GST_RATE,
        gstAmount,
        packagingFee,
        grandTotal,
      },
      paymentStatus: 'pending',
      orderStatus: 'pending_payment',
      idempotencyKey: idempotencyKey || undefined,
      estimatedDeliveryMinutes: maxPrep + 18,
    });

    await recordLog({
      level: 'info',
      category: 'order',
      action: `Created order ${order.orderNumber} (awaiting payment)`,
      req,
      targetType: 'Order',
      targetId: order._id,
      details: `Grand Total: ₹${grandTotal}`,
    });

    res.status(201).json({ success: true, order });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders
router.get('/', protect, async (req, res, next) => {
  try {
    const isCustomer = req.user.role === 'customer';
    const filter = isCustomer ? { customerId: req.user._id } : {};

    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    const orderIds = orders.map((o) => o._id);

    const [payments, deliveries] = await Promise.all([
      Payment.find({ orderId: { $in: orderIds } }).sort({ createdAt: -1 }).lean(),
      Delivery.find({ orderId: { $in: orderIds } }).lean(),
    ]);

    const paymentByOrder = new Map();
    for (const p of payments) {
      if (!paymentByOrder.has(String(p.orderId))) {
        paymentByOrder.set(String(p.orderId), p);
      }
    }
    const deliveryByOrder = new Map(deliveries.map((d) => [String(d.orderId), d]));

    const enriched = orders.map((order) => ({
      ...order,
      payment: paymentByOrder.get(String(order._id)) || null,
      delivery: deliveryByOrder.get(String(order._id)) || null,
    }));

    res.json({ success: true, orders: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id
router.get('/:id', protect, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).lean();
    if (!order) {
      return next(new AppError('Order not found.', 404));
    }

    if (
      req.user.role === 'customer' &&
      String(order.customerId) !== String(req.user._id)
    ) {
      return next(new AppError('Not authorized to view this order.', 403));
    }

    const [payment, delivery] = await Promise.all([
      Payment.findOne({ orderId: order._id }).sort({ createdAt: -1 }).lean(),
      Delivery.findOne({ orderId: order._id }).lean(),
    ]);

    res.json({
      success: true,
      order: {
        ...order,
        payment: payment || null,
        delivery: delivery || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/:id/cancel
router.post('/:id/cancel', protect, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return next(new AppError('Order not found.', 404));
    }

    const isOwner = String(order.customerId) === String(req.user._id);
    const isManagerOrAdmin = ['kitchen_manager', 'system_admin'].includes(req.user.role);
    if (!isOwner && !isManagerOrAdmin) {
      return next(new AppError('You cannot cancel this order.', 403));
    }

    const cancellableStatuses = ['pending_payment', 'order_placed', 'preparing'];
    if (!cancellableStatuses.includes(order.orderStatus)) {
      return next(
        new AppError(
          `Order cannot be cancelled once it is ${order.orderStatus.replace(/_/g, ' ')}.`,
          400
        )
      );
    }

    const reason = String(req.body.reason || 'Cancelled by user').trim();

    let stockRestored = false;
    if (order.inventoryDeducted && !order.inventoryRestored) {
      const result = await restoreInventoryForOrder(order._id, req.user._id, reason);
      stockRestored = result.restored;
    }

    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    order.cancellationReason = reason;
    if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'refunded';
      await Payment.updateMany(
        { orderId: order._id, status: 'success' },
        { $set: { status: 'refunded' } }
      );
    } else if (order.paymentStatus === 'pending') {
      order.paymentStatus = 'cancelled';
    }
    if (stockRestored) {
      order.inventoryRestored = true;
    }
    await order.save();

    await Delivery.findOneAndUpdate(
      { orderId: order._id },
      { $set: { status: 'cancelled' } }
    );

    await recordLog({
      level: 'warning',
      category: 'order',
      action: `Cancelled order ${order.orderNumber}`,
      req,
      targetType: 'Order',
      targetId: order._id,
      details: `Reason: ${reason}. Stock restored: ${stockRestored}`,
    });

    res.json({
      success: true,
      order,
      stockRestored,
      message: stockRestored
        ? 'Order cancelled, payment refunded, and deducted ingredients restored to inventory.'
        : 'Order cancelled successfully.',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
