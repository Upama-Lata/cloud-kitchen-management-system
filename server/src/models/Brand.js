const mongoose = require('mongoose');

/**
 * D2: Brands Data Store (Multi-Brand Virtual Kitchens)
 */
const brandSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Brand name is required'],
      trim: true,
      unique: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    cuisine: {
      type: String,
      required: [true, 'Cuisine type is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    accentColor: {
      type: String,
      default: '#f95d32',
    },
    bannerImageUrl: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Brand || mongoose.model('Brand', brandSchema);
