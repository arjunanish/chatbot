const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');

// Get categories (strictly scoped to authenticated restaurant admin's restaurantId)
const getCategories = asyncHandler(async (req, res, next) => {
  const restaurantId = req.user?.restaurantId;
  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const query = { restaurantId };
  if (req.query.all !== 'true') {
    query.active = true;
  }

  const categories = await Category.find(query).sort({ displayOrder: 1, createdAt: 1 });
  return ApiResponse.success(res, 'Categories retrieved successfully', { categories });
});

// Create Category (scoped to logged-in restaurant admin)
const createCategory = asyncHandler(async (req, res, next) => {
  const { name, description, displayOrder, active } = req.body;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with this request.', 403));
  }

  const safeNamePattern = escapeRegex(name.trim());
  const existingCategory = await Category.findOne({
    restaurantId,
    name: { $regex: new RegExp(`^${safeNamePattern}$`, 'i') }
  });

  if (existingCategory) {
    return next(new AppError(`Category '${name}' already exists in your restaurant menu.`, 400));
  }

  const category = await Category.create({
    restaurantId,
    name: name.trim(),
    description: description !== undefined ? String(description).trim() : '',
    displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
    active: active !== undefined ? Boolean(active) : true
  });

  return ApiResponse.created(res, 'Category created successfully', { category });
});

// Update Category (strict tenant check + field whitelist)
const updateCategory = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const category = await Category.findOne({ _id: id, restaurantId });
  if (!category) {
    return next(new AppError('Category not found or access unauthorized.', 404));
  }

  if (req.body.name && req.body.name.trim() !== category.name) {
    const safeNamePattern = escapeRegex(req.body.name.trim());
    const existing = await Category.findOne({
      restaurantId,
      _id: { $ne: id },
      name: { $regex: new RegExp(`^${safeNamePattern}$`, 'i') }
    });
    if (existing) {
      return next(new AppError(`Category '${req.body.name}' already exists.`, 400));
    }
    category.name = req.body.name.trim();
  }

  if (req.body.description !== undefined) category.description = String(req.body.description).trim();
  if (req.body.displayOrder !== undefined) category.displayOrder = Number(req.body.displayOrder) || 0;
  if (req.body.active !== undefined) category.active = Boolean(req.body.active);

  await category.save();

  return ApiResponse.success(res, 'Category updated successfully', { category });
});

// Delete Category (strict tenant check)
const deleteCategory = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    return next(new AppError('No restaurant associated with your account.', 403));
  }

  const category = await Category.findOne({ _id: id, restaurantId });
  if (!category) {
    return next(new AppError('Category not found or access unauthorized.', 404));
  }

  const assignedItemsCount = await MenuItem.countDocuments({
    restaurantId,
    categoryId: id,
    active: true
  });

  if (assignedItemsCount > 0) {
    return next(
      new AppError(`Cannot delete category with ${assignedItemsCount} active menu items. Reassign or delete items first.`, 400)
    );
  }

  await Category.findOneAndDelete({ _id: id, restaurantId });

  return ApiResponse.success(res, 'Category deleted successfully');
});

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory
};
