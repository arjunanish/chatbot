const CartService = require('../services/cartService');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/appError');

// Get cart by WhatsApp ID (strictly scoped by req.user.restaurantId)
const getCart = asyncHandler(async (req, res, next) => {
  const { whatsappId } = req.params;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const cart = await CartService.getOrCreateCart(restaurantId, whatsappId);
  return ApiResponse.success(res, 'Cart retrieved successfully', { cart });
});

// Add item to cart (strictly scoped by req.user.restaurantId)
const addItem = asyncHandler(async (req, res, next) => {
  const { whatsappId, menuItemId, quantity } = req.body;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const cart = await CartService.addItem(restaurantId, whatsappId, menuItemId, quantity);
  return ApiResponse.success(res, 'Item added to cart', { cart });
});

// Update item quantity in cart (strictly scoped by req.user.restaurantId)
const updateQuantity = asyncHandler(async (req, res, next) => {
  const { whatsappId, menuItemId, quantity } = req.body;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const cart = await CartService.updateItemQuantity(restaurantId, whatsappId, menuItemId, quantity);
  return ApiResponse.success(res, 'Cart updated successfully', { cart });
});

// Clear cart (strictly scoped by req.user.restaurantId)
const clearCart = asyncHandler(async (req, res, next) => {
  const { whatsappId } = req.params;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const cart = await CartService.clearCart(restaurantId, whatsappId);
  return ApiResponse.success(res, 'Cart cleared successfully', { cart });
});

module.exports = {
  getCart,
  addItem,
  updateQuantity,
  clearCart
};
