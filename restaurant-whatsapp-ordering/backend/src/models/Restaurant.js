const mongoose = require('mongoose');

const paymentRecordSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    date: {
      type: Date,
      default: Date.now
    },
    note: {
      type: String,
      default: ''
    }
  },
  { _id: false }
);

const restaurantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Restaurant name is required'],
      trim: true
    },
    logo: {
      type: String,
      trim: true,
      default: ''
    },
    description: {
      type: String,
      trim: true,
      default: 'Delicious food delivered directly to your doorstep.'
    },
    ownerName: {
      type: String,
      required: [true, 'Owner name is required'],
      trim: true
    },
    phone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: ''
    },
    address: {
      type: String,
      trim: true,
      default: ''
    },
    openingHours: {
      type: String,
      default: '10:00 AM - 11:00 PM'
    },
    whatsappPhoneNumberId: {
      type: String,
      required: [true, 'WhatsApp Phone Number ID is required'],
      unique: true,
      trim: true
    },
    whatsappAccessToken: {
      type: String,
      default: '',
      trim: true
    },
    upiId: {
      type: String,
      default: '',
      trim: true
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
      default: true // Store Open/Closed switch by restaurant admin
    },
    isBotActive: {
      type: Boolean,
      default: false // WhatsApp ordering chatbot ON/OFF toggle
    },
    botClosedReplyEnabled: {
      type: Boolean,
      default: true // When false, silently ignores inbound WhatsApp messages while bot is OFF
    },
    planType: {
      type: String,
      enum: ['monthly', 'half_yearly', 'yearly'],
      default: 'half_yearly'
    },
    planAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    totalPaid: {
      type: Number,
      default: 0,
      min: 0
    },
    balanceDue: {
      type: Number,
      default: 0,
      min: 0
    },
    subscriptionStartDate: {
      type: Date,
      default: Date.now
    },
    nextDueDate: {
      type: Date,
      required: [true, 'Next subscription due date is required']
    },
    gracePeriodDays: {
      type: Number,
      default: 5,
      min: 0
    },
    isManuallySuspended: {
      type: Boolean,
      default: false // Super admin kill switch
    },
    paymentHistory: [paymentRecordSchema]
  },
  {
    timestamps: true
  }
);

// Helper method to check if software access is active and allowed
restaurantSchema.methods.isAccessAllowed = function () {
  if (this.isManuallySuspended) return false;
  if (!this.nextDueDate) return true;
  const graceEnd = new Date(this.nextDueDate);
  graceEnd.setDate(graceEnd.getDate() + (this.gracePeriodDays || 0));
  return new Date() <= graceEnd;
};

// Compute dynamic status string for Super Admin views
restaurantSchema.methods.getSubscriptionStatus = function () {
  if (this.isManuallySuspended) return 'SUSPENDED';
  const now = new Date();
  const due = new Date(this.nextDueDate);
  if (now <= due) return 'ACTIVE';
  const graceEnd = new Date(due);
  graceEnd.setDate(graceEnd.getDate() + (this.gracePeriodDays || 0));
  if (now <= graceEnd) return 'GRACE_PERIOD';
  return 'EXPIRED';
};

const Restaurant = mongoose.model('Restaurant', restaurantSchema);

module.exports = Restaurant;
