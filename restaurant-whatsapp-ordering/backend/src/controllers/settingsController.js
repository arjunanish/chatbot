const Restaurant = require('../models/Restaurant');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/appError');
const sanitizeRestaurant = require('../utils/sanitizeRestaurant');
const { emitBotStatusUpdated } = require('../sockets/socketManager');

// Get Restaurant Settings (strictly scoped to current admin's req.user.restaurantId)
const getSettings = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your admin account.', 403));
  }

  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  const sObj = sanitizeRestaurant(restaurant);
  sObj.restaurantName = restaurant.name;
  sObj.subscriptionStatus = restaurant.getSubscriptionStatus();

  return ApiResponse.success(res, 'Restaurant settings retrieved', { settings: sObj });
});

// Admin Only: Update Restaurant Settings (strictly scoped + preserves token if blank)
const updateSettings = asyncHandler(async (req, res, next) => {
  if (!req.user?.restaurantId) {
    return next(new AppError('No restaurant associated with your admin account.', 403));
  }

  const restaurant = await Restaurant.findById(req.user.restaurantId);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  const allowedFields = [
    'name',
    'restaurantName',
    'logo',
    'description',
    'ownerName',
    'phone',
    'email',
    'address',
    'openingHours',
    'deliveryEnabled',
    'pickupEnabled',
    'deliveryFee',
    'minOrderAmount',
    'currency',
    'active',
    'isBotActive',
    'botClosedReplyEnabled',
    'upiId'
  ];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      if (field === 'restaurantName') {
        restaurant.name = String(req.body[field]).trim();
      } else {
        restaurant[field] = req.body[field];
      }
    }
  });

  if (typeof req.body.whatsappAccessToken === 'string') {
    const incomingToken = req.body.whatsappAccessToken.trim();
    if (incomingToken !== '' && !incomingToken.startsWith('****')) {
      restaurant.whatsappAccessToken = incomingToken;
    }
  }

  await restaurant.save();

  const sObj = sanitizeRestaurant(restaurant);
  sObj.restaurantName = restaurant.name;
  sObj.subscriptionStatus = restaurant.getSubscriptionStatus();

  return ApiResponse.success(res, 'Restaurant settings updated successfully', { settings: sObj });
});

// Admin Only: Toggle WhatsApp Ordering Chatbot ON / OFF
const toggleBot = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your admin account.', 403));
  }

  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) {
    return next(new AppError('Restaurant not found.', 404));
  }

  if (typeof req.body?.isBotActive === 'boolean') {
    restaurant.isBotActive = req.body.isBotActive;
  } else {
    restaurant.isBotActive = !restaurant.isBotActive;
  }

  await restaurant.save();
  emitBotStatusUpdated(restaurant._id, restaurant.isBotActive);

  console.log(
    `🤖 [Bot Toggle] Restaurant "${restaurant.name}" (${restaurant._id}) isBotActive=${restaurant.isBotActive}`
  );

  const sObj = sanitizeRestaurant(restaurant);
  sObj.restaurantName = restaurant.name;

  return ApiResponse.success(
    res,
    `WhatsApp Ordering Chatbot turned ${restaurant.isBotActive ? 'ON' : 'OFF'}`,
    {
      isBotActive: restaurant.isBotActive,
      restaurant: sObj
    }
  );
});

module.exports = {
  getSettings,
  updateSettings,
  toggleBot
};
