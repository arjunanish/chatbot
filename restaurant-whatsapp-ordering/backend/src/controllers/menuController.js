const MenuItem = require('../models/MenuItem');
const Category = require('../models/Category');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');

// Get full nested menu grouped by categories (strictly scoped by req.user.restaurantId)
const getFullMenu = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const categories = await Category.find({ restaurantId, active: true }).sort({ displayOrder: 1 });
  const categoryIds = categories.map((cat) => cat._id);

  const items = await MenuItem.find({
    restaurantId,
    categoryId: { $in: categoryIds },
    active: true
  }).sort({ name: 1 });

  const groupedMenu = categories.map((cat) => {
    return {
      _id: cat._id,
      name: cat.name,
      description: cat.description,
      displayOrder: cat.displayOrder,
      items: items.filter((item) => item.categoryId.toString() === cat._id.toString())
    };
  });

  return ApiResponse.success(res, 'Full menu retrieved successfully', { menu: groupedMenu });
});

// Get Menu Items (strictly scoped by req.user.restaurantId)
const getMenuItems = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const filter = { restaurantId };

  if (req.query.categoryId) {
    filter.categoryId = req.query.categoryId;
  }

  if (req.query.available !== undefined) {
    filter.available = req.query.available === 'true';
  }

  if (req.query.all !== 'true') {
    filter.active = true;
  }

  const items = await MenuItem.find(filter)
    .populate('categoryId', 'name')
    .sort({ createdAt: -1 });

  return ApiResponse.success(res, 'Menu items retrieved successfully', { items });
});

// Get Single Menu Item by ID (strictly scoped by req.user.restaurantId)
const getMenuItemById = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const item = await MenuItem.findOne({ _id: req.params.id, restaurantId }).populate('categoryId', 'name');
  if (!item) {
    return next(new AppError('Menu item not found or access unauthorized.', 404));
  }
  return ApiResponse.success(res, 'Menu item retrieved successfully', { item });
});

// Create Menu Item (strictly scoped by req.user.restaurantId)
const createMenuItem = asyncHandler(async (req, res, next) => {
  const { categoryId, name, description, price, image, available, active } = req.body;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with this request.', 403));
  }

  const categoryExists = await Category.findOne({ _id: categoryId, restaurantId });
  if (!categoryExists) {
    return next(new AppError('Selected category does not exist in your restaurant.', 404));
  }

  const item = await MenuItem.create({
    restaurantId,
    categoryId,
    name: name.trim(),
    description: description !== undefined ? String(description).trim() : '',
    price: Number(price),
    image: image ? String(image).trim() : '',
    available: available !== undefined ? Boolean(available) : true,
    active: active !== undefined ? Boolean(active) : true
  });

  return ApiResponse.created(res, 'Menu item created successfully', { item });
});

// Update Menu Item (strict tenant check + field whitelist)
const updateMenuItem = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const item = await MenuItem.findOne({ _id: id, restaurantId });
  if (!item) {
    return next(new AppError('Menu item not found or unauthorized.', 404));
  }

  if (req.body.categoryId) {
    const categoryExists = await Category.findOne({
      _id: req.body.categoryId,
      restaurantId
    });
    if (!categoryExists) {
      return next(new AppError('Target category does not exist in your restaurant.', 404));
    }
    item.categoryId = req.body.categoryId;
  }

  if (req.body.name !== undefined) item.name = String(req.body.name).trim();
  if (req.body.description !== undefined) item.description = String(req.body.description).trim();
  if (req.body.price !== undefined) item.price = Number(req.body.price);
  if (req.body.image !== undefined) item.image = String(req.body.image).trim();
  if (req.body.available !== undefined) item.available = Boolean(req.body.available);
  if (req.body.active !== undefined) item.active = Boolean(req.body.active);

  await item.save();

  return ApiResponse.success(res, 'Menu item updated successfully', { item });
});

// Delete Menu Item (strict tenant check)
const deleteMenuItem = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const item = await MenuItem.findOneAndDelete({ _id: id, restaurantId });
  if (!item) {
    return next(new AppError('Menu item not found or unauthorized.', 404));
  }

  return ApiResponse.success(res, 'Menu item deleted successfully');
});

module.exports = {
  getFullMenu,
  getMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem
};
