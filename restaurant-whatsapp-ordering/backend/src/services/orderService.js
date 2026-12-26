const Order = require('../models/Order');
const Customer = require('../models/Customer');
const Restaurant = require('../models/Restaurant');
const CartService = require('./cartService');
const WhatsAppService = require('./whatsappService');
const AppError = require('../utils/appError');
const { emitNewOrder, emitOrderStatusUpdated } = require('../sockets/socketManager');

class OrderService {
  static async createOrderFromCart({
    restaurantId,
    whatsappId,
    orderType = 'delivery',
    deliveryAddress = '',
    paymentMethod = 'cod',
    notes = ''
  }) {
    if (!restaurantId) {
      throw new AppError('Restaurant ID is required to place an order', 400);
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      throw new AppError('Restaurant not found', 404);
    }

    if (!restaurant.isAccessAllowed()) {
      throw new AppError('Restaurant subscription is currently inactive', 403);
    }

    if (!restaurant.active) {
      throw new AppError('Restaurant is currently not accepting orders (Store Closed)', 400);
    }

    const cart = await CartService.getOrCreateCart(restaurantId, whatsappId);

    if (!cart.items || cart.items.length === 0) {
      throw new AppError('Cannot place order with an empty cart', 400);
    }

    if (orderType === 'delivery' && !restaurant.deliveryEnabled) {
      throw new AppError('Delivery is currently unavailable', 400);
    }

    if (orderType === 'pickup' && !restaurant.pickupEnabled) {
      throw new AppError('Pickup is currently unavailable', 400);
    }

    if (cart.subtotal < restaurant.minOrderAmount) {
      throw new AppError(
        `Minimum order amount is ${restaurant.currency}${restaurant.minOrderAmount}`,
        400
      );
    }

    let customer = await Customer.findOne({ restaurantId, whatsappId });
    if (!customer) {
      customer = await Customer.create({
        restaurantId,
        whatsappId,
        phone: whatsappId,
        name: 'WhatsApp Guest',
        address: { fullAddress: deliveryAddress }
      });
    } else if (deliveryAddress && (!customer.address || !customer.address.fullAddress)) {
      customer.address = { ...customer.address, fullAddress: deliveryAddress };
      await customer.save();
    }

    const deliveryFee = orderType === 'delivery' ? (restaurant.deliveryFee || 0) : 0;
    const total = cart.subtotal + deliveryFee;

    const orderItems = cart.items.map((item) => ({
      menuItemId: item.menuItemId,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      itemTotal: item.itemTotal
    }));

    const order = await Order.create({
      restaurantId: restaurant._id,
      customer: customer._id,
      customerName: customer.name,
      customerPhone: customer.phone,
      whatsappId: customer.whatsappId,
      items: orderItems,
      subtotal: cart.subtotal,
      deliveryFee,
      total,
      orderType,
      deliveryAddress: orderType === 'delivery' ? deliveryAddress : 'Pickup at Restaurant',
      paymentMethod,
      paymentMode: orderType === 'pickup' ? 'Pay at Pickup' : 'Pay on Delivery',
      paymentStatus: paymentMethod === 'online' ? 'paid' : 'pending',
      orderStatus: 'pending',
      notes
    });

    customer.totalOrders += 1;
    customer.totalSpent += total;
    customer.lastOrderAt = new Date();
    await customer.save();

    await CartService.clearCart(restaurantId, whatsappId);

    // Real-time socket broadcast to this restaurant's staff dashboard
    emitNewOrder(order);

    return order;
  }

  static async updateStatus(orderId, newStatus, note = '', restaurantId = null) {
    const filter = { _id: orderId };
    if (restaurantId) filter.restaurantId = restaurantId;

    const order = await Order.findOne(filter);
    if (!order) {
      throw new AppError('Order not found or unauthorized', 404);
    }

    order.orderStatus = newStatus;
    order.statusHistory.push({
      status: newStatus,
      timestamp: new Date(),
      note: note || `Status changed to ${newStatus}`
    });

    if (newStatus === 'delivered' && order.paymentMethod === 'cod') {
      order.paymentStatus = 'paid';
    }

    await order.save();
    console.log(`✅ Order #${order.orderNumber} updated to status "${newStatus}" in DB`);

    // 1. Emit real-time socket event
    emitOrderStatusUpdated(order);

    // 2. Dispatch automated WhatsApp notification to customer
    const targetPhone = order.whatsappId || order.customerPhone;
    if (targetPhone) {
      const cleanTo = String(targetPhone).replace(/\D/g, '');
      try {
        console.log(`📲 Sending WhatsApp status "${newStatus}" to: ${cleanTo}`);
        // Fetch restaurant credentials if available
        const restaurant = await Restaurant.findById(order.restaurantId);
        await WhatsAppService.sendOrderStatusUpdate(
          cleanTo,
          order,
          newStatus,
          restaurant?.whatsappAccessToken || null,
          restaurant?.whatsappPhoneNumberId || null
        );
        console.log(` WhatsApp status message delivered to ${cleanTo}`);
      } catch (err) {
        console.error(`❌ Meta notification failure for ${cleanTo}:`, err.response?.data || err.message);
      }
    }

    return order;
  }
}

module.exports = OrderService;
