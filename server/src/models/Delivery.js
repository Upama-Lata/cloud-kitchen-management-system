const mongoose = require('mongoose');

/**
 * D5: Deliveries Data Store
 */
const deliverySchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    orderNumber: {
      type: String,
      required: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerName: { type: String, required: true },
    customerPhone: { type: String, default: '' },
    deliveryAddress: { type: String, required: true },
    riderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    riderName: { type: String, default: '' },
    status: {
      type: String,
      enum: ['unassigned', 'assigned', 'out_for_delivery', 'delivered', 'cancelled'],
      default: 'unassigned',
      index: true,
    },
    assignedAt: { type: Date, default: null },
    pickedUpAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    estimatedMinutes: { type: Number, default: 25 },
    simulatedGps: {
      lat: { type: Number, default: 12.9716 },
      lng: { type: Number, default: 77.5946 },
      checkpointLabel: { type: String, default: 'Kitchen Hub — Ready for Dispatch' },
      isDemoData: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Delivery || mongoose.model('Delivery', deliverySchema);
