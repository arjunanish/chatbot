const { body, param } = require('express-validator');

const createMenuItemValidator = [
  body('categoryId')
    .isMongoId()
    .withMessage('A valid categoryId is required'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Menu item name is required')
    .isLength({ max: 100 })
    .withMessage('Item name cannot exceed 100 characters'),
  body('description')
    .optional()
    .trim(),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('image')
    .optional()
    .trim(),
  body('available')
    .optional()
    .isBoolean()
    .withMessage('Available must be a boolean'),
  body('active')
    .optional()
    .isBoolean()
    .withMessage('Active must be a boolean')
];

const updateMenuItemValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid menu item ID'),
  body('categoryId')
    .optional()
    .isMongoId()
    .withMessage('Invalid categoryId'),
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Item name cannot be empty')
    .isLength({ max: 100 })
    .withMessage('Item name cannot exceed 100 characters'),
  body('description')
    .optional()
    .trim(),
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('image')
    .optional()
    .trim(),
  body('available')
    .optional()
    .isBoolean()
    .withMessage('Available must be a boolean'),
  body('active')
    .optional()
    .isBoolean()
    .withMessage('Active must be a boolean')
];

module.exports = {
  createMenuItemValidator,
  updateMenuItemValidator
};