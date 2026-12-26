const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Customer must belong to a restaurant'],
      index: true
    },
    name: {
      type: String,
      trim: true,
      default: 'WhatsApp Guest'
    },
    phone: {
      type: String,
      required: [true, 'Customer phone number is required'],
      trim: true
    },
    whatsappId: {
      type: String,
      required: [true, 'WhatsApp ID is required'],
      trim: true
    },
    address: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      landmark: { type: String, trim: true, default: '' },
      fullAddress: { type: String, trim: true, default: '' }
    },
    totalOrders: {
      type: Number,
      default: 0,
      min: 0
    },
    totalSpent: {
      type: Number,
      default: 0,
      min: 0
    },
    lastOrderAt: {
      type: Date
    },
    active: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

customerSchema.index({ restaurantId: 1, whatsappId: 1 }, { unique: true });
customerSchema.index({ restaurantId: 1, phone: 1 });

const Customer = mongoose.model('Customer', customerSchema);

module.exports = Customer;
