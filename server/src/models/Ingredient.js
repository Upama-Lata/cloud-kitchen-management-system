const mongoose = require('mongoose');

/**
 * D3: Ingredients Data Store
 */
const ingredientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Ingredient name is required'],
      trim: true,
      unique: true,
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      trim: true,
      unique: true,
      uppercase: true,
    },
    category: {
      type: String,
      trim: true,
      default: 'Pantry',
    },
    currentStock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      enum: ['kg', 'g', 'L', 'ml', 'pcs', 'packs'],
      default: 'kg',
    },
    minThreshold: {
      type: Number,
      required: true,
      min: 0,
      default: 5,
    },
    costPerUnit: {
      type: Number,
      min: 0,
      default: 0,
    },
    lastRestockedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

ingredientSchema.virtual('isLowStock').get(function isLowStock() {
  return this.currentStock <= this.minThreshold;
});

module.exports = mongoose.models.Ingredient || mongoose.model('Ingredient', ingredientSchema);
