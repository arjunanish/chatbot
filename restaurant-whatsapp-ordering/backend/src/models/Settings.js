const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    restaurantName: {
      type: String,
      required: [true, 'Restaurant name is required'],
      trim: true,
      default: 'My Restaurant'
    },
    description: {
      type: String,
      trim: true,
      default: 'Delicious food delivered directly to your doorstep.'
    },
    phone: {
      type: String,
      required: [true, 'Contact phone number is required'],
      trim: true,
      default: '+919876543210'
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'contact@restaurant.com'
    },
    address: {
      type: String,
      trim: true,
      default: '123 Main Street, City Center'
    },
    logo: {
      type: String,
      default: ''
    },
    openingHours: {
      type: String,
      default: '10:00 AM - 11:00 PM'
    },
    deliveryEnabled: {
      type: Boolean,
      default: true
    },
    pickupEnabled: {
      type: Boolean,
      default: true
    },
    deliveryFee: {
      type: Number,
      default: 50,
      min: [0, 'Delivery fee cannot be negative']
    },
    minOrderAmount: {
      type: Number,
      default: 100,
      min: [0, 'Minimum order amount cannot be negative']
    },
    currency: {
      type: String,
      default: '₹'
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

// Helper static method to fetch or initialize the single restaurant settings record
settingsSchema.statics.getSettings = async function () {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({});
  }
  return settings;
};

const Settings = mongoose.model('Settings', settingsSchema);

module.exports = Settings;