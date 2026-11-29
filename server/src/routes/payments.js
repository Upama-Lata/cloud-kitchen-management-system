const express = require('express');
const crypto = require('crypto');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Delivery = require('../models/Delivery');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { validateStockForItems } = require('../utils/inventoryService');
const { recordLog } = require('../utils/logger');

const router = express.Router();

// POST /api/payments/process
router.post('/process', protect, async (req, res, next) => {
  try {
    const {
      orderId,
      method = 'upi',
      methodDetails = '',
      outcome = 'success',
      idempotencyKey,
    } = req.body;

    if (!orderId) {
      return next(new AppError('Order ID is required.', 400));
    }
    if (!['upi', 'card', 'netbanking'].includes(method)) {
      return next(new AppError('Unsupported payment method.', 400));
    }
    if (!['success', 'failure', 'cancelled'].includes(outcome)) {
      return next(new AppError('Invalid payment simulation outcome.', 400));
    }

    // Prevent duplicate payment submission
    if (idempotencyKey) {
      const existingPayment = await Payment.findOne({ idempotencyKey }).lean();
      if (existingPayment) {
        const existingOrder = await Order.findById(existingPayment.orderId).lean();
        return res.status(200).json({
          success: true,
          duplicatePrevented: true,
          payment: existingPayment,
          order: existingOrder,
        });
      }
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return next(new AppError('Order not found.', 404));
    }
    if (
      req.user.role === 'customer' &&
      String(order.customerId) !== String(req.user._id)
    ) {
      return next(new AppError('You are not authorized to pay for this order.', 403));
    }
    if (order.paymentStatus === 'paid') {
      return next(new AppError('This order has already been paid.', 409));
    }
    if (order.orderStatus === 'cancelled') {
      return next(new AppError('Cannot pay for a cancelled order.', 400));
    }

    const txnSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const transactionId = `TXN-KP-${Date.now().toString().slice(-6)}-${txnSuffix}`;
    const receiptNumber = `RCPT-${Date.now().toString().slice(-7)}-${crypto.randomInt(10, 99)}`;

    if (outcome === 'failure' || outcome === 'cancelled') {
      const status = outcome === 'failure' ? 'failed' : 'cancelled';
      const payment = await Payment.create({
        orderId: order._id,
        customerId: order.customerId,
        transactionId,
        receiptNumber,
        method,
        methodDetails: String(methodDetails || '').trim(),
        amount: order.billing.grandTotal,
        status,
        failureReason:
          status === 'failed'
            ? 'Simulated bank/gateway decline'
            : 'Customer cancelled payment window',
        idempotencyKey: idempotencyKey || undefined,
      });

      order.paymentStatus = status;
      if (status === 'cancelled') {
        order.orderStatus = 'cancelled';
        order.cancelledAt = new Date();
        order.cancellationReason = 'Payment cancelled at gateway';
      }
      await order.save();

      await recordLog({
        level: 'warning',
        category: 'payment',
        action: `Payment ${status} for order ${order.orderNumber}`,
        req,
        targetType: 'Payment',
        targetId: payment._id,
        details: `Method: ${method}, Transaction: ${transactionId}`,
      });

      return res.status(status === 'failed' ? 402 : 200).json({
        success: false,
        status,
        payment,
        order,
        message:
          status === 'failed'
            ? 'Payment failed at simulated gateway. You can retry with another method.'
            : 'Payment cancelled by user.',
      });
    }

    // Re-validate stock right before confirming paid order
    const stockCheck = await validateStockForItems(order.items);
    if (!stockCheck.available) {
      const missingNames = stockCheck.insufficient.map((i) => i.name).join(', ');
      return next(
        new AppError(
          `Cannot complete payment because stock ran out for: ${missingNames}`,
          409
        )
      );
    }

    // Atomic guard so concurrent payment requests cannot mark the same order paid twice
    const updatedOrder = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $ne: 'paid' } },
      {
        $set: {
          paymentStatus: 'paid',
          orderStatus: 'order_placed',
        },
      },
      { new: true }
    );

    if (!updatedOrder) {
      return next(new AppError('Order payment was already processed.', 409));
    }

    const payment = await Payment.create({
      orderId: updatedOrder._id,
      customerId: updatedOrder.customerId,
      transactionId,
      receiptNumber,
      method,
      methodDetails: String(methodDetails || method.toUpperCase()).trim(),
      amount: updatedOrder.billing.grandTotal,
      status: 'success',
      idempotencyKey: idempotencyKey || undefined,
      paidAt: new Date(),
    });

    // Create Delivery record ready in dispatch queue
    const delivery = await Delivery.findOneAndUpdate(
      { orderId: updatedOrder._id },
      {
        $setOnInsert: {
          orderId: updatedOrder._id,
          orderNumber: updatedOrder.orderNumber,
          customerId: updatedOrder.customerId,
          customerName: updatedOrder.customerName,
          customerPhone: req.user.phone || '+91 98000 00000',
          deliveryAddress: updatedOrder.deliveryAddress,
          status: 'unassigned',
          estimatedMinutes: updatedOrder.estimatedDeliveryMinutes || 30,
          simulatedGps: {
            lat: 12.9352,
            lng: 77.6245,
            checkpointLabel: 'KitchenPulse Central Hub — Awaiting Kitchen Prep (Demo Data)',
            isDemoData: true,
          },
        },
      },
      { upsert: true, new: true }
    );

    await recordLog({
      level: 'info',
      category: 'payment',
      action: `Payment succeeded for order ${updatedOrder.orderNumber}`,
      req,
      targetType: 'Payment',
      targetId: payment._id,
      details: `Txn: ${transactionId}, Amount: ₹${payment.amount}, Method: ${method}`,
    });

    res.json({
      success: true,
      payment,
      order: updatedOrder,
      delivery,
      message: 'Payment successful! Order sent to Kitchen Display System.',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
