const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Customer = require('../models/Customer');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const DeliveryBoy = require('../models/DeliveryBoy');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { isStrongPassword, PASSWORD_REQUIREMENTS_MSG } = require('../utils/passwordPolicy');
const sanitizeRestaurant = require('../utils/sanitizeRestaurant');

// Super Admin Overview Statistics
const getStats = asyncHandler(async (req, res) => {
  const restaurants = await Restaurant.find();

  let activeCount = 0;
  let graceCount = 0;
  let expiredOrSuspendedCount = 0;
  let totalRevenue = 0;
  let totalBalanceDue = 0;

  restaurants.forEach((r) => {
    const status = r.getSubscriptionStatus();
    if (status === 'ACTIVE') activeCount++;
    else if (status === 'GRACE_PERIOD') graceCount++;
    else expiredOrSuspendedCount++;

    totalRevenue += r.totalPaid || 0;
    totalBalanceDue += r.balanceDue || 0;
  });

  return ApiResponse.success(res, 'Super Admin overview statistics', {
    stats: {
      totalRestaurants: restaurants.length,
      activeRestaurants: activeCount,
      gracePeriodRestaurants: graceCount,
      expiredOrSuspendedCount,
      totalRevenue,
      totalBalanceDue
    }
  });
});

// List All Restaurants with Linked Admin Details & Computed Status
const getRestaurants = asyncHandler(async (req, res) => {
  const restaurants = await Restaurant.find().sort({ createdAt: -1 });

  // Fetch restaurant_admin user profiles for all restaurants
  const restaurantIds = restaurants.map((r) => r._id);
  const admins = await User.find({
    restaurantId: { $in: restaurantIds },
    role: { $in: ['RestaurantAdmin', 'restaurant_admin'] }
  }).select('name username email phone restaurantId');

  const adminMap = {};
  admins.forEach((adm) => {
    adminMap[adm.restaurantId.toString()] = adm;
  });

  const formatted = restaurants.map((r) => {
    const rObj = sanitizeRestaurant(r);
    rObj.subscriptionStatus = r.getSubscriptionStatus();
    rObj.isAllowed = r.isAccessAllowed();
    rObj.admin = adminMap[r._id.toString()] || null;
    return rObj;
  });

  return ApiResponse.success(res, 'Restaurants list retrieved', {
    restaurants: formatted
  });
});

// Get Single Restaurant Details (with Admin Info, Orders Count, and Payment History)
const getRestaurantById = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const restaurant = await Restaurant.findById(id);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  const admin = await User.findOne({
    restaurantId: restaurant._id,
    role: { $in: ['RestaurantAdmin', 'restaurant_admin'] }
  }).select('name username email phone createdAt updatedAt');

  const totalOrders = await Order.countDocuments({ restaurantId: restaurant._id });

  const rObj = sanitizeRestaurant(restaurant);
  rObj.subscriptionStatus = restaurant.getSubscriptionStatus();
  rObj.isAllowed = restaurant.isAccessAllowed();
  rObj.admin = admin || null;
  rObj.totalOrders = totalOrders;

  return ApiResponse.success(res, 'Restaurant details retrieved', {
    restaurant: rObj
  });
});

// Create New Restaurant & Linked Restaurant Admin Account
const createRestaurant = asyncHandler(async (req, res, next) => {
  const {
    name,
    ownerName,
    phone,
    email,
    address,
    whatsappPhoneNumberId,
    whatsappAccessToken,
    upiId,
    planType,
    planAmount,
    paidAmount,
    nextDueDate,
    adminUsername,
    adminPassword
  } = req.body;

  if (!name || !ownerName || !phone || !whatsappPhoneNumberId || !nextDueDate) {
    return next(new AppError('Restaurant name, owner name, phone, WhatsApp Phone Number ID, and Next Due Date are required.', 400));
  }

  if (!adminUsername || !adminPassword) {
    return next(new AppError('Admin login username and password are required.', 400));
  }

  if (!isStrongPassword(adminPassword)) {
    return next(new AppError(PASSWORD_REQUIREMENTS_MSG, 400));
  }

  // Check unique constraints
  const existingPhoneId = await Restaurant.findOne({ whatsappPhoneNumberId: whatsappPhoneNumberId.trim() });
  if (existingPhoneId) {
    return next(new AppError(`WhatsApp Phone Number ID '${whatsappPhoneNumberId}' is already assigned to restaurant '${existingPhoneId.name}'.`, 400));
  }

  const cleanUsername = adminUsername.trim().toLowerCase();
  const [existingUsername, existingDeliveryUsername] = await Promise.all([
    User.findOne({ username: cleanUsername }),
    DeliveryBoy.findOne({ username: cleanUsername })
  ]);
  if (existingUsername || existingDeliveryUsername) {
    return next(new AppError(`Username '${adminUsername}' is already taken. Please choose another username.`, 400));
  }

  const cleanEmail = (email && email.trim() ? email.trim() : `${cleanUsername}@restaurant.local`).toLowerCase();
  const existingEmail = await User.findOne({ email: cleanEmail });
  if (existingEmail) {
    return next(new AppError(`Email '${cleanEmail}' is already registered to another account.`, 400));
  }

  const parsedPlanAmount = Number(planAmount) || 0;
  const parsedPaidAmount = Number(paidAmount) || 0;
  const initialBalance = Math.max(0, parsedPlanAmount - parsedPaidAmount);

  const initialPaymentHistory = [];
  if (parsedPaidAmount > 0) {
    initialPaymentHistory.push({
      amount: parsedPaidAmount,
      date: new Date(),
      note: 'Initial subscription payment'
    });
  }

  // 1. Create Restaurant Document
  const restaurant = await Restaurant.create({
    name: name.trim(),
    ownerName: ownerName.trim(),
    phone: phone.trim(),
    email: cleanEmail,
    address: (address || '').trim(),
    whatsappPhoneNumberId: whatsappPhoneNumberId.trim(),
    whatsappAccessToken: (whatsappAccessToken || '').trim(),
    upiId: (upiId || '').trim(),
    planType: planType || 'half_yearly',
    planAmount: parsedPlanAmount,
    totalPaid: parsedPaidAmount,
    balanceDue: initialBalance,
    nextDueDate: new Date(nextDueDate),
    paymentHistory: initialPaymentHistory
  });

  // 2. Create Linked Restaurant Admin User (rollback restaurant if user creation fails)
  let adminUser;
  try {
    adminUser = await User.create({
      name: ownerName.trim(),
      username: cleanUsername,
      email: cleanEmail,
      phone: phone.trim(),
      password: adminPassword,
      role: 'RestaurantAdmin',
      restaurantId: restaurant._id
    });
  } catch (err) {
    await Restaurant.findByIdAndDelete(restaurant._id);
    return next(new AppError(`Failed to create admin user: ${err.message}`, 400));
  }

  return ApiResponse.created(res, 'Restaurant and Admin user created successfully', {
    restaurant: {
      ...sanitizeRestaurant(restaurant),
      subscriptionStatus: restaurant.getSubscriptionStatus(),
      admin: {
        id: adminUser._id,
        name: adminUser.name,
        username: adminUser.username,
        email: adminUser.email,
        phone: adminUser.phone
      }
    }
  });
});

// Update Restaurant & Admin Details
const updateRestaurant = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const {
    name,
    ownerName,
    phone,
    email,
    address,
    whatsappPhoneNumberId,
    whatsappAccessToken,
    upiId,
    deliveryFee,
    minOrderAmount,
    currency,
    active,
    planType,
    planAmount,
    nextDueDate,
    gracePeriodDays,
    adminEmail,
    adminPhone,
    newAdminPassword
  } = req.body;

  const restaurant = await Restaurant.findById(id);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  // Validate WhatsApp Phone Number ID uniqueness if changed
  if (whatsappPhoneNumberId && whatsappPhoneNumberId.trim() !== restaurant.whatsappPhoneNumberId) {
    const existingPhoneId = await Restaurant.findOne({
      whatsappPhoneNumberId: whatsappPhoneNumberId.trim(),
      _id: { $ne: restaurant._id }
    });
    if (existingPhoneId) {
      return next(new AppError(`WhatsApp Phone Number ID '${whatsappPhoneNumberId}' is already assigned to restaurant '${existingPhoneId.name}'.`, 400));
    }
    restaurant.whatsappPhoneNumberId = whatsappPhoneNumberId.trim();
  }

  if (name !== undefined) restaurant.name = name.trim();
  if (ownerName !== undefined) restaurant.ownerName = ownerName.trim();
  if (phone !== undefined) restaurant.phone = phone.trim();
  if (email !== undefined && email.trim() !== '') restaurant.email = email.trim().toLowerCase();
  if (address !== undefined) restaurant.address = address.trim();
  if (typeof whatsappAccessToken === 'string') {
    const incomingToken = whatsappAccessToken.trim();
    if (incomingToken !== '' && !incomingToken.startsWith('****')) {
      restaurant.whatsappAccessToken = incomingToken;
    }
  }
  if (upiId !== undefined) restaurant.upiId = upiId.trim();
  if (deliveryFee !== undefined) restaurant.deliveryFee = Number(deliveryFee) || 0;
  if (minOrderAmount !== undefined) restaurant.minOrderAmount = Number(minOrderAmount) || 0;
  if (currency !== undefined) restaurant.currency = currency.trim();
  if (active !== undefined) restaurant.active = Boolean(active);
  if (planType !== undefined) restaurant.planType = planType;
  if (planAmount !== undefined) {
    restaurant.planAmount = Number(planAmount) || 0;
    restaurant.balanceDue = Math.max(0, restaurant.planAmount - (restaurant.totalPaid || 0));
  }
  if (nextDueDate !== undefined) restaurant.nextDueDate = new Date(nextDueDate);
  if (gracePeriodDays !== undefined) restaurant.gracePeriodDays = Number(gracePeriodDays) || 5;

  await restaurant.save();

  // Update linked admin user if it exists, or create one if missing (@no_user)
  let adminUser = await User.findOne({
    restaurantId: restaurant._id,
    role: { $in: ['RestaurantAdmin', 'restaurant_admin'] }
  });

  if (adminUser) {
    if (ownerName !== undefined && ownerName.trim() !== '') {
      adminUser.name = ownerName.trim();
    }
    if (adminEmail !== undefined && adminEmail.trim() !== '') {
      const cleanEmail = adminEmail.trim().toLowerCase();
      const existingEmail = await User.findOne({ email: cleanEmail, _id: { $ne: adminUser._id } });
      if (existingEmail) {
        return next(new AppError(`Email '${cleanEmail}' is already registered to another account.`, 400));
      }
      adminUser.email = cleanEmail;
    }
    if (adminPhone !== undefined && adminPhone.trim() !== '') {
      adminUser.phone = adminPhone.trim();
    }
    if (newAdminPassword && newAdminPassword.trim() !== '') {
      if (!isStrongPassword(newAdminPassword)) {
        return next(new AppError(PASSWORD_REQUIREMENTS_MSG, 400));
      }
      adminUser.password = newAdminPassword;
    }
    await adminUser.save();
  } else if ((adminEmail && adminEmail.trim() !== '') || (newAdminPassword && newAdminPassword.trim() !== '')) {
    if (!adminEmail || adminEmail.trim() === '' || !newAdminPassword || newAdminPassword.trim() === '') {
      return next(new AppError('Both Admin Email and New Password are required to create a missing admin account.', 400));
    }

    if (!isStrongPassword(newAdminPassword)) {
      return next(new AppError(PASSWORD_REQUIREMENTS_MSG, 400));
    }

    const cleanEmail = adminEmail.trim().toLowerCase();
    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      return next(new AppError(`Email '${cleanEmail}' is already registered to another account.`, 400));
    }

    const baseUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '') || 'admin';
    let cleanUsername = baseUsername;
    const existingUsername = await User.findOne({ username: cleanUsername });
    if (existingUsername) {
      cleanUsername = `${baseUsername}_${Date.now().toString().slice(-4)}`;
    }

    adminUser = await User.create({
      name: (ownerName || restaurant.ownerName).trim(),
      username: cleanUsername,
      email: cleanEmail,
      phone: (adminPhone && adminPhone.trim() ? adminPhone : restaurant.phone).trim(),
      password: newAdminPassword,
      role: 'RestaurantAdmin',
      restaurantId: restaurant._id
    });
  }

  const rObj = sanitizeRestaurant(restaurant);
  rObj.subscriptionStatus = restaurant.getSubscriptionStatus();
  rObj.isAllowed = restaurant.isAccessAllowed();
  rObj.admin = adminUser ? {
    id: adminUser._id,
    name: adminUser.name,
    username: adminUser.username,
    email: adminUser.email,
    phone: adminUser.phone
  } : null;

  return ApiResponse.success(res, 'Restaurant and admin details updated successfully', {
    restaurant: rObj
  });
});

// Cascade Delete Restaurant and All Associated Entities
const deleteRestaurant = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const restaurant = await Restaurant.findById(id);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  // Safe Cascade Delete across all collections belonging to this restaurant
  const [
    deletedUsers,
    deletedDeliveryBoys,
    deletedCategories,
    deletedMenuItems,
    deletedCustomers,
    deletedCarts,
    deletedOrders
  ] = await Promise.all([
    User.deleteMany({ restaurantId: restaurant._id }),
    DeliveryBoy.deleteMany({ restaurantId: restaurant._id }),
    Category.deleteMany({ restaurantId: restaurant._id }),
    MenuItem.deleteMany({ restaurantId: restaurant._id }),
    Customer.deleteMany({ restaurantId: restaurant._id }),
    Cart.deleteMany({ restaurantId: restaurant._id }),
    Order.deleteMany({ restaurantId: restaurant._id })
  ]);

  await Restaurant.findByIdAndDelete(restaurant._id);

  console.log(`🗑️ [CASCADE DELETE] Restaurant '${restaurant.name}' (${restaurant._id}) removed completely.`);

  return ApiResponse.success(res, `Restaurant '${restaurant.name}' and all associated records permanently deleted.`, {
    deletedSummary: {
      restaurantId: restaurant._id,
      restaurantName: restaurant.name,
      users: deletedUsers.deletedCount,
      categories: deletedCategories.deletedCount,
      menuItems: deletedMenuItems.deletedCount,
      customers: deletedCustomers.deletedCount,
      carts: deletedCarts.deletedCount,
      orders: deletedOrders.deletedCount
    }
  });
});

// Record a Payment / Renew Subscription
const addPayment = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { amount, note, newNextDueDate } = req.body;

  const paymentAmount = Number(amount);
  if (isNaN(paymentAmount) || paymentAmount <= 0) {
    return next(new AppError('Please provide a valid payment amount greater than 0.', 400));
  }

  const restaurant = await Restaurant.findById(id);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  restaurant.totalPaid = (restaurant.totalPaid || 0) + paymentAmount;
  restaurant.balanceDue = Math.max(0, (restaurant.balanceDue || 0) - paymentAmount);

  restaurant.paymentHistory.push({
    amount: paymentAmount,
    date: new Date(),
    note: note || 'Renewal payment'
  });

  if (newNextDueDate) {
    restaurant.nextDueDate = new Date(newNextDueDate);
  }

  await restaurant.save();

  return ApiResponse.success(res, 'Payment recorded successfully', {
    restaurant: {
      ...sanitizeRestaurant(restaurant),
      subscriptionStatus: restaurant.getSubscriptionStatus()
    }
  });
});

// Toggle Manual Kill Switch (Suspend / Unsuspend)
const toggleSuspend = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const restaurant = await Restaurant.findById(id);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  restaurant.isManuallySuspended = !restaurant.isManuallySuspended;
  await restaurant.save();

  const newStatus = restaurant.getSubscriptionStatus();

  return ApiResponse.success(
    res,
    `Restaurant access ${restaurant.isManuallySuspended ? 'SUSPENDED' : 'UNSUSPENDED'} successfully`,
    {
      isManuallySuspended: restaurant.isManuallySuspended,
      subscriptionStatus: newStatus
    }
  );
});

module.exports = {
  getStats,
  getRestaurants,
  getRestaurantById,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  addPayment,
  toggleSuspend
};