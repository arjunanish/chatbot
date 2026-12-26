const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const deliveryBoySchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'DeliveryBoy must belong to a restaurant'],
      index: true
    },
    name: {
      type: String,
      required: [true, 'DeliveryBoy name is required'],
      trim: true,
      maxlength: [60, 'Name cannot exceed 60 characters']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters']
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters long'],
      select: false
    },
    isActive: {
      type: Boolean,
      default: true
    },
    role: {
      type: String,
      enum: ['DeliveryBoy'],
      default: 'DeliveryBoy'
    }
  },
  {
    timestamps: true
  }
);

deliveryBoySchema.index({ restaurantId: 1, isActive: 1 });

// Hash password before saving
deliveryBoySchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
deliveryBoySchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const DeliveryBoy = mongoose.model('DeliveryBoy', deliveryBoySchema);

module.exports = DeliveryBoy;
