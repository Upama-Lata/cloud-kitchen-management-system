const mongoose = require('mongoose');

/**
 * D3: Recipes Data Store (Maps MenuItems to required Ingredients)
 */
const recipeSchema = new mongoose.Schema(
  {
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
      unique: true,
    },
    ingredients: [
      {
        ingredientId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Ingredient',
          required: true,
        },
        quantityRequired: {
          type: Number,
          required: true,
          min: [0.001, 'Quantity required must be positive'],
        },
      },
    ],
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Recipe || mongoose.model('Recipe', recipeSchema);
