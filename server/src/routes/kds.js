const express = require('express');
const Order = require('../models/Order');
const Delivery = require('../models/Delivery');
const { protect, authorize } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { deductInventoryForOrder } = require('../utils/inventoryService');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// GET /api/kds/orders
router.get(
  '/orders',
  protect,
  authorize('kitchen_staff', 'kitchen_manager', 'system_admin'),
  async (_req, res, next) => {
    try {
      const orders = await Order.find({
        paymentStatus: 'paid',
        orderStatus: { $in: ['order_placed', 'preparing', 'ready_for_pickup'] },
      })
        .sort({ createdAt: 1 })
        .lean();

      const orderIds = orders.map((o) => o._id);
      const deliveries = await Delivery.find({ orderId: { $in: orderIds } }).lean();
      const deliveryMap = new Map(deliveries.map((d) => [String(d.orderId), d]));

      const enriched = orders.map((o) => ({
        ...o,
        delivery: deliveryMap.get(String(o._id)) || null,
      }));

      res.json({ success: true, orders: enriched });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/kds/orders/:id/status
router.patch(
  '/orders/:id/status',
  protect,
  authorize('kitchen_staff', 'kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const { status } = req.body;
      const validTransitions = {
        order_placed: 'preparing',
        preparing: 'ready_for_pickup',
      };

      const order = await Order.findById(req.params.id);
      if (!order) {
        return next(new AppError('Order not found.', 404));
      }
      if (order.paymentStatus !== 'paid') {
        return next(new AppError('Only paid orders can enter kitchen preparation.', 400));
      }
      if (validTransitions[order.orderStatus] !== status) {
        return next(
          new AppError(
            `Invalid KDS transition from ${order.orderStatus} to ${status}.`,
            400
          )
        );
      }

      let deductionInfo = null;
      if (status === 'preparing') {
        // Automatically deduct recipe ingredients when paid order enters preparation
        deductionInfo = await deductInventoryForOrder(order._id, req.user._id);
        order.inventoryDeducted = true;
        order.prepStartedAt = new Date();
      } else if (status === 'ready_for_pickup') {
        order.readyAt = new Date();
        await Delivery.findOneAndUpdate(
          { orderId: order._id },
          {
            $set: {
              'simulatedGps.checkpointLabel':
                'Packed at Dispatch Counter — Ready for Rider Pickup (Demo Data)',
              estimatedMinutes: 18,
            },
          }
        );
      }

      order.orderStatus = status;
      await order.save();

      await recordLog({
        level: 'info',
        category: 'kds',
        action: `Order ${order.orderNumber} moved to ${status.replace(/_/g, ' ')}`,
        req,
        targetType: 'Order',
        targetId: order._id,
        details: deductionInfo
          ? `Inventory auto-deducted (${deductionInfo.transactions.length} ingredient entries)`
          : '',
      });

      res.json({
        success: true,
        order,
        inventoryDeductedCount: deductionInfo ? deductionInfo.transactions.length : 0,
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
