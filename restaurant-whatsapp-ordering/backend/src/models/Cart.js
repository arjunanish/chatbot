const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: [true, 'Menu item reference is required']
    },
    name: {
      type: String,
      required: true
    },
    price: {
      type: Number,
      required: true,
      min: [0, 'Item price cannot be negative']
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Item quantity must be at least 1'],
      default: 1
    },
    itemTotal: {
      type: Number,
      required: true,
      min: [0, 'Item total cannot be negative']
    }
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Cart must belong to a restaurant'],
      index: true
    },
    whatsappId: {
      type: String,
      required: [true, 'WhatsApp ID / Phone number is required'],
      index: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null
    },
    items: [cartItemSchema],
    subtotal: {
      type: Number,
      default: 0,
      min: 0
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: 0
    },
    total: {
      type: Number,
      default: 0,
      min: 0
    },
    orderType: {
      type: String,
      enum: ['delivery', 'pickup'],
      default: 'delivery'
    },
    deliveryAddress: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['active', 'converted', 'abandoned'],
      default: 'active',
      index: true
    },
    conversationStep: {
      type: String,
      enum: [
        'IDLE',
        'MAIN_MENU',
        'VIEWING_CATEGORY',
        'SELECTING_QUANTITY',
        'IN_CART',
        'SELECTING_ORDER_TYPE',
        'ENTERING_ADDRESS',
        'CONFIRMING_ORDER'
      ],
      default: 'MAIN_MENU'
    },
    sessionMetadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

cartSchema.index({ restaurantId: 1, whatsappId: 1 });

// Calculate totals before saving
cartSchema.pre('save', function () {
  if (this.items && this.items.length > 0) {
    this.subtotal = this.items.reduce((sum, item) => sum + item.itemTotal, 0);
  } else {
    this.subtotal = 0;
  }
  this.total = this.subtotal + (this.deliveryFee || 0);
});

const Cart = mongoose.model('Cart', cartSchema);

module.exports = Cart;
