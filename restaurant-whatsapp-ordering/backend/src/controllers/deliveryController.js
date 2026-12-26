const DeliveryBoy = require('../models/DeliveryBoy');
const User = require('../models/User');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const OrderService = require('../services/orderService');
const WhatsAppService = require('../services/whatsappService');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { isStrongPassword, PASSWORD_REQUIREMENTS_MSG } = require('../utils/passwordPolicy');
const { disconnectUserSockets, emitOrderStatusUpdated } = require('../sockets/socketManager');

// ================= RESTAURANT ADMIN: MANAGE DELIVERY BOYS =================

// List all DeliveryBoys for the logged-in restaurant (exclude password hash)
const getDeliveryBoys = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const deliveryBoys = await DeliveryBoy.find({ restaurantId })
    .select('-password')
    .sort({ createdAt: -1 });

  return ApiResponse.success(res, 'Delivery boys retrieved successfully', { deliveryBoys });
});

// Create a new DeliveryBoy under the logged-in restaurant
const createDeliveryBoy = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const { name, phone, username, password, isActive } = req.body;
  if (!name || !phone || !username || !password) {
    return next(new AppError('Name, phone, username, and password are required.', 400));
  }

  if (!isStrongPassword(password)) {
    return next(new AppError(PASSWORD_REQUIREMENTS_MSG, 400));
  }

  const cleanUsername = String(username).trim().toLowerCase();
  const cleanPhone = String(phone).trim();

  const [existingDeliveryBoy, existingUser, existingPhone] = await Promise.all([
    DeliveryBoy.findOne({ username: cleanUsername }),
    User.findOne({ username: cleanUsername }),
    DeliveryBoy.findOne({ phone: cleanPhone })
  ]);

  if (existingDeliveryBoy || existingUser) {
    return next(new AppError(`Username '${username}' is already taken.`, 400));
  }

  if (existingPhone) {
    return next(new AppError(`Phone number '${cleanPhone}' is already registered to a delivery boy.`, 400));
  }

  const deliveryBoy = await DeliveryBoy.create({
    restaurantId,
    name: String(name).trim(),
    phone: cleanPhone,
    username: cleanUsername,
    password,
    isActive: isActive !== undefined ? Boolean(isActive) : true
  });

  const safeObj = deliveryBoy.toObject();
  delete safeObj.password;

  return ApiResponse.created(res, 'Delivery boy account created successfully', { deliveryBoy: safeObj });
});

// Toggle DeliveryBoy active/deactivated status (strict tenant isolation + socket disconnect)
const toggleDeliveryBoyActive = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  const { id } = req.params;

  const deliveryBoy = await DeliveryBoy.findOne({ _id: id, restaurantId }).select('-password');
  if (!deliveryBoy) {
    return next(new AppError('Delivery boy not found or unauthorized.', 404));
  }

  deliveryBoy.isActive = !deliveryBoy.isActive;
  await deliveryBoy.save();

  if (!deliveryBoy.isActive) {
    const disconnected = disconnectUserSockets(deliveryBoy._id);
    console.log(
      `🚫 [DeliveryBoy Blocked] @${deliveryBoy.username} (${deliveryBoy._id}) deactivated. Disconnected ${disconnected} active socket(s).`
    );
  }

  return ApiResponse.success(
    res,
    `Delivery boy ${deliveryBoy.isActive ? 'activated' : 'blocked'} successfully`,
    { deliveryBoy }
  );
});

// Permanently Delete DeliveryBoy (strict tenant isolation + socket disconnect)
const deleteDeliveryBoy = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  const { id } = req.params;

  const deleted = await DeliveryBoy.findOneAndDelete({ _id: id, restaurantId });
  if (!deleted) {
    return next(new AppError('Delivery boy not found or unauthorized.', 404));
  }

  disconnectUserSockets(id);

  return ApiResponse.success(res, 'Delivery boy permanently deleted');
});

// Assign DeliveryBoy to a specific delivery order & send WhatsApp notification to customer
const assignOrderDeliveryBoy = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  const { orderId } = req.params;
  const { deliveryBoyId } = req.body;

  const order = await Order.findOne({ _id: orderId, restaurantId });
  if (!order) {
    return next(new AppError('Order not found or unauthorized.', 404));
  }

  if (order.orderType !== 'delivery') {
    return next(new AppError('Delivery boy assignment is only applicable for delivery orders.', 400));
  }

  if (!deliveryBoyId) {
    return next(new AppError('Please select an active delivery boy to assign.', 400));
  }

  const deliveryBoy = await DeliveryBoy.findOne({
    _id: deliveryBoyId,
    restaurantId,
    isActive: true
  }).select('-password');

  if (!deliveryBoy) {
    return next(new AppError('Active delivery boy not found for your restaurant.', 404));
  }

  order.deliveryBoyId = deliveryBoy._id;
  order.assignedDeliveryBoy = deliveryBoy._id;
  order.assignedDeliveryBoyName = deliveryBoy.name;

  if (order.orderStatus === 'ready' || order.orderStatus === 'confirmed' || order.orderStatus === 'preparing') {
    order.orderStatus = 'out_for_delivery';
    order.statusHistory.push({
      status: 'out_for_delivery',
      timestamp: new Date(),
      note: `Assigned to Delivery Partner ${deliveryBoy.name} (${deliveryBoy.phone})`
    });
  } else {
    order.statusHistory.push({
      status: order.orderStatus,
      timestamp: new Date(),
      note: `Delivery Partner updated to ${deliveryBoy.name} (${deliveryBoy.phone})`
    });
  }

  await order.save();
  await order.populate('deliveryBoyId', 'name phone username');

  // Broadcast real-time update to restaurant dashboard and assigned delivery boy
  emitOrderStatusUpdated(order);

  // Send automated WhatsApp Cloud API notification to customer
  let whatsappNotified = false;
  const targetPhone = order.whatsappId || order.customerPhone;
  if (targetPhone) {
    const cleanTo = String(targetPhone).replace(/\D/g, '');
    const messageText = `Your order #${order.orderNumber} is out for delivery! Delivery Partner: ${deliveryBoy.name}, Contact: ${deliveryBoy.phone}. You can contact them directly for delivery updates.`;
    try {
      const restaurant = await Restaurant.findById(restaurantId);
      await WhatsAppService.sendText(
        cleanTo,
        messageText,
        restaurant?.whatsappAccessToken || null,
        restaurant?.whatsappPhoneNumberId || null
      );
      whatsappNotified = true;
      console.log(`📲 Customer ${cleanTo} notified of delivery partner ${deliveryBoy.name} for #${order.orderNumber}`);
    } catch (err) {
      console.error(`❌ Failed to notify customer ${cleanTo} on delivery assignment:`, err.response?.data || err.message);
    }
  }

  return ApiResponse.success(
    res,
    `Assigned to ${deliveryBoy.name}${whatsappNotified ? ' and customer notified on WhatsApp' : ''}`,
    {
      order,
      whatsappNotified
    }
  );
});

// ================= DELIVERY BOY PORTAL ENDPOINTS =================

// Get ONLY orders specifically assigned to the logged-in DeliveryBoy (strict selective assignment + tenant isolation)
const getMyOrders = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  const deliveryBoyId = req.user?._id;

  if (!restaurantId || !deliveryBoyId) {
    return next(new AppError('No restaurant or delivery boy profile associated with your account.', 403));
  }

  const orders = await Order.find({
    restaurantId,
    deliveryBoyId
  })
    .sort({ createdAt: -1 })
    .limit(50);

  return ApiResponse.success(res, 'Assigned delivery orders retrieved', { orders });
});

// DeliveryBoy updates status ONLY for orders assigned to them within their restaurant
const updateDeliveryOrderStatus = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  const deliveryBoyId = req.user?._id;
  const { orderId } = req.params;
  const { status } = req.body;

  if (!['out_for_delivery', 'delivered'].includes(status)) {
    return next(
      new AppError('Delivery boys can only update status to "out_for_delivery" or "delivered".', 403)
    );
  }

  const assignedOrder = await Order.findOne({
    _id: orderId,
    restaurantId,
    deliveryBoyId
  });

  if (!assignedOrder) {
    return next(
      new AppError('Order not found or not assigned to your delivery account.', 404)
    );
  }

  const order = await OrderService.updateStatus(
    orderId,
    status,
    `Updated by delivery partner ${req.user.name}`,
    restaurantId
  );

  return ApiResponse.success(res, `Order marked as ${status.replace(/_/g, ' ')}`, { order });
});

module.exports = {
  getDeliveryBoys,
  createDeliveryBoy,
  toggleDeliveryBoyActive,
  deleteDeliveryBoy,
  assignOrderDeliveryBoy,
  getMyOrders,
  getDeliveryOrders: getMyOrders,
  updateDeliveryOrderStatus
};
