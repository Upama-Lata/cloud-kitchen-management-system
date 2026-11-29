const mongoose = require('mongoose');

/**
 * D6: Reports / SystemLogs Data Store (Audit Trails & Security Alerts)
 */
const systemLogSchema = new mongoose.Schema(
  {
    level: {
      type: String,
      enum: ['info', 'warning', 'security', 'error'],
      default: 'info',
      index: true,
    },
    category: {
      type: String,
      enum: ['auth', 'order', 'payment', 'inventory', 'kds', 'delivery', 'admin', 'seed'],
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorEmail: {
      type: String,
      default: 'system',
    },
    actorRole: {
      type: String,
      default: 'system',
    },
    targetType: {
      type: String,
      default: '',
    },
    targetId: {
      type: String,
      default: '',
    },
    details: {
      type: String,
      default: '',
    },
    ipAddress: {
      type: String,
      default: '',
    },
    isSecurityAlert: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.SystemLog || mongoose.model('SystemLog', systemLogSchema);
