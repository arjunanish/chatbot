const mongoose = require('mongoose');
const Restaurant = require('../models/Restaurant');
const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const WhatsAppService = require('../services/whatsappService');
const { emitNewOrder } = require('../sockets/socketManager');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');

// Helper for safe currency display
const getSafeCurrency = (restaurant) => {
  const curr = restaurant?.currency?.trim();
  return !curr || curr === '40' ? '₹' : curr;
};

// Public: GET /api/public/restaurant/:restaurantId/menu
const getPublicRestaurantMenu = asyncHandler(async (req, res, next) => {
  const { restaurantId } = req.params;

  const cleanedId = String(restaurantId || '').trim();
  if (!mongoose.isValidObjectId(cleanedId)) {
    return next(new AppError('This restaurant ordering link is invalid or incomplete. Please request a fresh link from the restaurant.', 400));
  }

  const restaurant = await Restaurant.findById(cleanedId);
  if (!restaurant) {
    return next(new AppError('Restaurant not found. It may have moved or been removed.', 404));
  }

  if (!restaurant.isAccessAllowed()) {
    return next(new AppError('This restaurant ordering portal is temporarily unavailable.', 403));
  }

  const categories = await Category.find({
    restaurantId: restaurant._id,
    active: true
  }).sort({ displayOrder: 1, createdAt: 1 });

  const categoryIds = categories.map((cat) => cat._id);

  const items = await MenuItem.find({
    restaurantId: restaurant._id,
    categoryId: { $in: categoryIds },
    active: true,
    available: true
  }).sort({ name: 1 });

  const groupedCategories = categories
    .map((cat) => {
      const catItems = items.filter(
        (it) => String(it.categoryId) === String(cat._id)
      );
      return {
        _id: cat._id,
        name: cat.name,
        description: cat.description || '',
        displayOrder: cat.displayOrder || 0,
        items: catItems
      };
    })
    .filter((cat) => cat.items.length > 0);

  return ApiResponse.success(res, 'Public restaurant menu retrieved', {
    restaurant: {
      _id: restaurant._id,
      id: restaurant._id,
      name: restaurant.name,
      logo: restaurant.logo || '',
      address: restaurant.address || '',
      tagline: restaurant.description || '',
      description: restaurant.description || '',
      openingHours: restaurant.openingHours || '',
      currency: getSafeCurrency(restaurant),
      deliveryFee: Number(restaurant.deliveryFee) || 0,
      minOrderAmount: Number(restaurant.minOrderAmount) || 0,
      deliveryEnabled: restaurant.deliveryEnabled !== false,
      pickupEnabled: restaurant.pickupEnabled !== false,
      isBotActive: restaurant.isBotActive === true,
      active: restaurant.active !== false
    },
    categories: groupedCategories,
    menuItems: items
  });
});

// Public: POST /api/public/orders
const createPublicOrder = asyncHandler(async (req, res, next) => {
  const {
    restaurantId,
    customerPhone,
    customerName,
    orderType = 'Delivery',
    deliveryAddress = '',
    items = []
  } = req.body;

  if (!restaurantId || !mongoose.isValidObjectId(restaurantId)) {
    return next(new AppError('Valid restaurantId is required.', 400));
  }

  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  if (!restaurant.isAccessAllowed()) {
    return next(new AppError('This restaurant is currently unavailable.', 403));
  }

  if (restaurant.isBotActive !== true) {
    return next(new AppError('Sorry, this restaurant is currently closed for online orders.', 400));
  }

  const normalizedPhone = String(customerPhone || '').replace(/\D/g, '');
  if (!normalizedPhone || normalizedPhone.length < 8) {
    return next(new AppError('Please provide a valid WhatsApp phone number.', 400));
  }

  const cleanName = String(customerName || '').trim();
  if (!cleanName) {
    return next(new AppError('Please enter your name to place the order.', 400));
  }

  const normalizedType = String(orderType || 'Delivery').trim().toLowerCase() === 'pickup'
    ? 'pickup'
    : 'delivery';

  if (normalizedType === 'delivery' && restaurant.deliveryEnabled === false) {
    return next(new AppError('Delivery is currently disabled for this restaurant.', 400));
  }
  if (normalizedType === 'pickup' && restaurant.pickupEnabled === false) {
    return next(new AppError('Pickup is currently disabled for this restaurant.', 400));
  }

  const cleanAddress = String(deliveryAddress || '').trim();
  if (normalizedType === 'delivery' && cleanAddress.length < 5) {
    return next(new AppError('Please enter your complete delivery address.', 400));
  }

  if (!Array.isArray(items) || items.length === 0) {
    return next(new AppError('Your cart is empty. Please add at least one item.', 400));
  }

  // Re-verify menu items against MongoDB under this exact restaurantId to prevent tampering
  const menuItemIds = items.map((it) => it.menuItemId).filter((id) => mongoose.isValidObjectId(id));
  const dbMenuItems = await MenuItem.find({
    _id: { $in: menuItemIds },
    restaurantId: restaurant._id,
    active: true,
    available: true
  });

  const dbItemMap = {};
  dbMenuItems.forEach((doc) => {
    dbItemMap[String(doc._id)] = doc;
  });

  const orderItems = [];
  let subtotal = 0;

  for (const cartIt of items) {
    const dbItem = dbItemMap[String(cartIt.menuItemId)];
    if (!dbItem) {
      return next(
        new AppError(`Item "${cartIt.name || 'selected dish'}" is unavailable or does not belong to this restaurant.`, 400)
      );
    }
    const qty = Math.max(1, Math.min(99, parseInt(cartIt.quantity, 10) || 1));
    const unitPrice = Number(dbItem.price) || 0;
    const itemTotal = unitPrice * qty;

    orderItems.push({
      menuItemId: dbItem._id,
      name: dbItem.name,
      price: unitPrice,
      quantity: qty,
      itemTotal
    });

    subtotal += itemTotal;
  }

  const minOrder = Number(restaurant.minOrderAmount) || 0;
  if (subtotal < minOrder) {
    const curr = getSafeCurrency(restaurant);
    return next(
      new AppError(`Minimum order amount is ${curr}${minOrder}. Please add more items.`, 400)
    );
  }

  const deliveryFee = normalizedType === 'delivery' ? (Number(restaurant.deliveryFee) || 0) : 0;
  const total = subtotal + deliveryFee;
  const paymentMode = normalizedType === 'pickup' ? 'Pay at Pickup' : 'Pay on Delivery';
  const paymentLabelShort = normalizedType === 'pickup' ? 'Cash at Pickup' : 'Cash on Delivery';

  // Find or create customer record under this restaurant
  let customer = await Customer.findOne({
    restaurantId: restaurant._id,
    $or: [{ whatsappId: normalizedPhone }, { phone: normalizedPhone }]
  });

  if (!customer) {
    customer = await Customer.create({
      restaurantId: restaurant._id,
      whatsappId: normalizedPhone,
      phone: normalizedPhone,
      name: cleanName,
      address: normalizedType === 'delivery' ? { fullAddress: cleanAddress } : {}
    });
  } else {
    customer.name = cleanName;
    if (normalizedType === 'delivery' && cleanAddress) {
      customer.address = {
        ...(customer.address ? customer.address.toObject() : {}),
        fullAddress: cleanAddress
      };
    }
  }

  const order = await Order.create({
    restaurantId: restaurant._id,
    customer: customer._id,
    customerName: cleanName,
    customerPhone: normalizedPhone,
    whatsappId: normalizedPhone,
    items: orderItems,
    subtotal,
    deliveryFee,
    total,
    orderType: normalizedType,
    deliveryAddress: normalizedType === 'delivery' ? cleanAddress : 'Pickup at Restaurant',
    paymentMethod: 'cod',
    paymentMode,
    paymentStatus: 'pending',
    orderStatus: 'pending',
    notes: `Web order placed by ${cleanName}`
  });

  customer.totalOrders = (customer.totalOrders || 0) + 1;
  customer.totalSpent = (customer.totalSpent || 0) + total;
  customer.lastOrderAt = new Date();
  await customer.save();

  // Emit real-time Socket.IO event strictly to this restaurant's admin room
  emitNewOrder(order);

  // Send one short automated WhatsApp Cloud API confirmation message to the customer
  const curr = getSafeCurrency(restaurant);
  const confirmationMsg =
    `✅ *${restaurant.name}*: Order *#${order.orderNumber}* received — Total *${curr}${total}* (${paymentLabelShort}).\n` +
    `Thank you, ${cleanName}! We'll send live order updates here.`;

  let whatsappNotified = false;
  try {
    await WhatsAppService.sendText(
      normalizedPhone,
      confirmationMsg,
      restaurant.whatsappAccessToken || null,
      restaurant.whatsappPhoneNumberId || null
    );
    whatsappNotified = true;
  } catch (err) {
    console.error(
      `❌ [${restaurant.name}] WhatsApp order confirmation failed for ${normalizedPhone}:`,
      err.response?.data || err.message
    );
  }

  return ApiResponse.created(res, 'Order placed successfully', {
    order: {
      ...order.toObject(),
      status: 'Pending',
      paymentMode
    },
    restaurantName: restaurant.name,
    whatsappNotified
  });
});

module.exports = {
  getPublicRestaurantMenu,
  createPublicOrder
};
