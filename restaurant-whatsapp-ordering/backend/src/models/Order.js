const mongoose = require('mongoose');
const Counter = require('./Counter');

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true
    },
    name: {
      type: String,
      required: true
    },
    price: {
      type: Number,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    itemTotal: {
      type: Number,
      required: true
    }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Order must belong to a restaurant'],
      index: true
    },
    orderNumber: {
      type: String,
      unique: true
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true
    },
    customerName: {
      type: String,
      required: true
    },
    customerPhone: {
      type: String,
      required: true
    },
    whatsappId: {
      type: String,
      required: true
    },
    items: [orderItemSchema],
    subtotal: {
      type: Number,
      required: true,
      min: 0
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: 0
    },
    total: {
      type: Number,
      required: true,
      min: 0
    },
    orderType: {
      type: String,
      enum: ['delivery', 'pickup'],
      required: true,
      default: 'delivery'
    },
    deliveryAddress: {
      type: String,
      default: ''
    },
    paymentMethod: {
      type: String,
      enum: ['cod', 'online'],
      required: true,
      default: 'cod'
    },
    paymentMode: {
      type: String,
      enum: ['Pay on Delivery', 'Pay at Pickup'],
      default: function () {
        return this.orderType === 'pickup' ? 'Pay at Pickup' : 'Pay on Delivery';
      }
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending'
    },
    orderStatus: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'preparing',
        'ready',
        'out_for_delivery',
        'delivered',
        'cancelled'
      ],
      default: 'pending'
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        note: { type: String, default: '' }
      }
    ],
    notes: {
      type: String,
      default: ''
    },
    deliveryBoyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryBoy',
      default: null,
      index: true
    },
    assignedDeliveryBoy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryBoy',
      default: null
    },
    assignedDeliveryBoyName: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

// Auto-generate human-friendly sequential order number
orderSchema.pre('save', async function () {
  if (this.isNew && !this.orderNumber) {
    const counter = await Counter.findOneAndUpdate(
      { id: 'orderNumber' },
      { $inc: { seq: 1 } },
      { returnDocument: 'after', upsert: true }
    );
    this.orderNumber = `ORD-${counter.seq}`;
    this.statusHistory.push({
      status: this.orderStatus,
      timestamp: new Date(),
      note: 'Order placed'
    });
  }
});

orderSchema.index({ restaurantId: 1, orderStatus: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, deliveryBoyId: 1, createdAt: -1 });

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
