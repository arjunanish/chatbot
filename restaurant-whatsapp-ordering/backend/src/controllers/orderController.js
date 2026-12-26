const Order = require('../models/Order');
const OrderService = require('../services/orderService');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');

const getTodayISTString = () => {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return istNow.toISOString().slice(0, 10);
};

// Place Order (strictly scoped by authenticated restaurant admin's restaurantId)
const createOrder = asyncHandler(async (req, res, next) => {
  const { whatsappId, orderType, deliveryAddress, paymentMethod, notes } = req.body;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const order = await OrderService.createOrderFromCart({
    restaurantId,
    whatsappId,
    orderType,
    deliveryAddress,
    paymentMethod,
    notes
  });

  return ApiResponse.created(res, 'Order placed successfully', { order });
});

// Admin: Calendar-Wise Full Order History for a Specific Date (GET /api/orders/history?date=YYYY-MM-DD)
const getOrderHistory = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const dateStr = req.query.date ? String(req.query.date).trim() : getTodayISTString();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return next(new AppError('Invalid date format. Please use YYYY-MM-DD.', 400));
  }

  // Exact 00:00:00.000 to 23:59:59.999 in IST (+05:30)
  const startOfDay = new Date(`${dateStr}T00:00:00.000+05:30`);
  const endOfDay = new Date(`${dateStr}T23:59:59.999+05:30`);

  if (Number.isNaN(startOfDay.getTime()) || Number.isNaN(endOfDay.getTime())) {
    return next(new AppError('Invalid calendar date provided.', 400));
  }

  const rawOrders = await Order.find({
    restaurantId,
    createdAt: { $gte: startOfDay, $lte: endOfDay }
  })
    .populate('customer', 'name phone')
    .populate('deliveryBoyId', 'name phone username')
    .sort({ createdAt: -1 });

  let totalRevenue = 0;
  let deliveryOrdersCount = 0;
  let pickupOrdersCount = 0;

  const orders = rawOrders.map((doc) => {
    const obj = doc.toObject();
    if (!obj.paymentMode) {
      obj.paymentMode = obj.orderType === 'pickup' ? 'Pay at Pickup' : 'Pay on Delivery';
    }
    if (obj.orderType === 'delivery') {
      deliveryOrdersCount += 1;
    } else if (obj.orderType === 'pickup') {
      pickupOrdersCount += 1;
    }
    if (obj.orderStatus !== 'cancelled') {
      totalRevenue += Number(obj.total) || 0;
    }
    return obj;
  });

  return ApiResponse.success(res, 'Order history retrieved successfully', {
    date: dateStr,
    orders,
    summary: {
      totalOrders: orders.length,
      totalRevenue,
      deliveryOrdersCount,
      pickupOrdersCount
    }
  });
});

// Admin: Get Orders List (strictly scoped by req.user.restaurantId)
const getOrders = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;
  const { status, search } = req.query;

  const filter = { restaurantId };

  if (status && status !== 'all') {
    filter.orderStatus = String(status);
  }

  if (search && String(search).trim()) {
    const safeSearch = escapeRegex(String(search).trim());
    filter.$or = [
      { orderNumber: { $regex: safeSearch, $options: 'i' } },
      { customerName: { $regex: safeSearch, $options: 'i' } },
      { customerPhone: { $regex: safeSearch, $options: 'i' } }
    ];
  }

  const total = await Order.countDocuments(filter);
  const orders = await Order.find(filter)
    .populate('customer', 'name phone')
    .populate('deliveryBoyId', 'name phone username')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  return ApiResponse.success(res, 'Orders retrieved successfully', {
    orders,
    pagination: {
      total,
      page,
      pages: Math.ceil(total / limit),
      limit
    }
  });
});

// Admin: Get Single Order Details by ID (strictly scoped by req.user.restaurantId)
const getOrderById = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const order = await Order.findOne({ _id: req.params.id, restaurantId })
    .populate('customer')
    .populate('deliveryBoyId', 'name phone username');
  if (!order) {
    return next(new AppError('Order not found or unauthorized.', 404));
  }
  return ApiResponse.success(res, 'Order details retrieved', { order });
});

// Admin: Update Order Status (strictly scoped by req.user.restaurantId)
const updateOrderStatus = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const { id } = req.params;
  const { status, note } = req.body;

  const order = await OrderService.updateStatus(id, status, note, restaurantId);

  return ApiResponse.success(res, `Order status updated to ${status}`, { order });
});

// Admin: Dashboard Summary Statistics (strictly scoped by req.user.restaurantId)
const getDashboardStats = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const todayStr = getTodayISTString();
  const today = new Date(`${todayStr}T00:00:00.000+05:30`);

  const [
    todayOrdersCount,
    pendingOrdersCount,
    preparingOrdersCount,
    completedOrdersCount,
    todayRevenueResult,
    recentOrders
  ] = await Promise.all([
    Order.countDocuments({ restaurantId, createdAt: { $gte: today } }),
    Order.countDocuments({ restaurantId, orderStatus: 'pending' }),
    Order.countDocuments({ restaurantId, orderStatus: { $in: ['confirmed', 'preparing', 'ready', 'out_for_delivery'] } }),
    Order.countDocuments({ restaurantId, orderStatus: 'delivered' }),
    Order.aggregate([
      { $match: { restaurantId, createdAt: { $gte: today }, orderStatus: { $ne: 'cancelled' } } },
      { $group: { _id: null, totalRevenue: { $sum: '$total' } } }
    ]),
    Order.find({ restaurantId }).sort({ createdAt: -1 }).limit(5)
  ]);

  const todayRevenue = todayRevenueResult.length > 0 ? todayRevenueResult[0].totalRevenue : 0;

  return ApiResponse.success(res, 'Dashboard statistics retrieved', {
    stats: {
      todayOrdersCount,
      pendingOrdersCount,
      preparingOrdersCount,
      completedOrdersCount,
      todayRevenue,
      recentOrders
    }
  });
});

module.exports = {
  createOrder,
  getOrderHistory,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getDashboardStats
};
