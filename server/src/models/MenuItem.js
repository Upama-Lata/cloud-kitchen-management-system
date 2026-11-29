const mongoose = require('mongoose');

/**
 * D2: MenuItems Data Store
 */
const menuItemSchema = new mongoose.Schema(
  {
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      required: [true, 'Brand is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      index: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [1, 'Price must be positive'],
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
    },
    prepTimeMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 180,
      default: 15,
    },
    isVeg: {
      type: Boolean,
      default: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    tags: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

menuItemSchema.index({ name: 'text', description: 'text', category: 'text' });

module.exports = mongoose.models.MenuItem || mongoose.model('MenuItem', menuItemSchema);
