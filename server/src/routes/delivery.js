const express = require('express');
const Delivery = require('../models/Delivery');
const Order = require('../models/Order');
const { User } = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// GET /api/delivery/orders
router.get(
  '/orders',
  protect,
  authorize('delivery_personnel', 'kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const isRider = req.user.role === 'delivery_personnel';
      const filter = isRider
        ? {
            $or: [
              { riderId: req.user._id },
              { status: 'unassigned' },
            ],
          }
        : {};

      const deliveries = await Delivery.find(filter)
        .populate('orderId', 'orderStatus billing items specialInstructions createdAt readyAt')
        .sort({ createdAt: -1 })
        .limit(80)
        .lean();

      res.json({
        success: true,
        deliveries: deliveries.filter((d) => d.status !== 'cancelled'),
        isAvailable: req.user.isAvailable,
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/delivery/availability
router.patch(
  '/availability',
  protect,
  authorize('delivery_personnel'),
  async (req, res, next) => {
    try {
      const isAvailable =
        req.body.isAvailable !== undefined
          ? Boolean(req.body.isAvailable)
          : !req.user.isAvailable;

      const user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { isAvailable } },
        { new: true }
      );

      await recordLog({
        level: 'info',
        category: 'delivery',
        action: `Rider availability set to ${isAvailable ? 'Available' : 'Offline'}`,
        req,
      });

      res.json({ success: true, isAvailable: user.isAvailable, user: user.toJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/delivery/:id/accept
router.post(
  '/:id/accept',
  protect,
  authorize('delivery_personnel', 'kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      if (req.user.role === 'delivery_personnel' && !req.user.isAvailable) {
        return next(
          new AppError('Switch your availability to Available before accepting deliveries.', 400)
        );
      }

      const riderId = req.body.riderId || req.user._id;
      const rider = await User.findById(riderId);
      if (!rider) {
        return next(new AppError('Rider not found.', 404));
      }

      const delivery = await Delivery.findOneAndUpdate(
        { _id: req.params.id, status: 'unassigned' },
        {
          $set: {
            riderId: rider._id,
            riderName: rider.name,
            status: 'assigned',
            assignedAt: new Date(),
            estimatedMinutes: 20,
            'simulatedGps.checkpointLabel': `Rider ${rider.name} Assigned — Heading to Kitchen Hub (Demo Data)`,
            'simulatedGps.isDemoData': true,
          },
        },
        { new: true }
      ).populate('orderId', 'orderStatus billing items specialInstructions');

      if (!delivery) {
        return next(new AppError('Delivery is already assigned or no longer available.', 409));
      }

      await recordLog({
        level: 'info',
        category: 'delivery',
        action: `Delivery accepted for order ${delivery.orderNumber}`,
        req,
        targetType: 'Delivery',
        targetId: delivery._id,
        details: `Rider: ${rider.name}`,
      });

      res.json({ success: true, delivery });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/delivery/:id/status
router.patch(
  '/:id/status',
  protect,
  authorize('delivery_personnel', 'kitchen_manager', 'system_admin'),
  async (req, res, next) => {
    try {
      const { status } = req.body;
      const validNext = {
        assigned: 'out_for_delivery',
        out_for_delivery: 'delivered',
      };

      const delivery = await Delivery.findById(req.params.id);
      if (!delivery) {
        return next(new AppError('Delivery record not found.', 404));
      }

      if (
        req.user.role === 'delivery_personnel' &&
        String(delivery.riderId) !== String(req.user._id)
      ) {
        return next(new AppError('This delivery is not assigned to you.', 403));
      }

      if (validNext[delivery.status] !== status) {
        return next(
          new AppError(`Invalid delivery transition from ${delivery.status} to ${status}.`, 400)
        );
      }

      const order = await Order.findById(delivery.orderId);
      if (!order) {
        return next(new AppError('Associated order not found.', 404));
      }

      if (status === 'out_for_delivery') {
        if (!['ready_for_pickup', 'out_for_delivery'].includes(order.orderStatus)) {
          return next(
            new AppError(
              'Kitchen has not marked this order Ready for Pickup yet.',
              400
            )
          );
        }
        delivery.status = 'out_for_delivery';
        delivery.pickedUpAt = new Date();
        delivery.estimatedMinutes = 12;
        delivery.simulatedGps = {
          lat: 12.9612,
          lng: 77.6387,
          checkpointLabel: 'En Route — 1.8 km from Destination (Demo Data)',
          isDemoData: true,
        };
        order.orderStatus = 'out_for_delivery';
      } else if (status === 'delivered') {
        delivery.status = 'delivered';
        delivery.deliveredAt = new Date();
        delivery.estimatedMinutes = 0;
        delivery.simulatedGps = {
          lat: 12.9784,
          lng: 77.6408,
          checkpointLabel: 'Delivered at Customer Doorstep (Demo Data)',
          isDemoData: true,
        };
        order.orderStatus = 'delivered';
        order.deliveredAt = new Date();
        order.estimatedDeliveryMinutes = 0;
      }

      await Promise.all([delivery.save(), order.save()]);

      await recordLog({
        level: 'info',
        category: 'delivery',
        action: `Delivery ${delivery.orderNumber} updated to ${status.replace(/_/g, ' ')}`,
        req,
        targetType: 'Delivery',
        targetId: delivery._id,
      });

      res.json({ success: true, delivery, order });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
