const { body } = require('express-validator');

const updateSettingsValidator = [
  body('restaurantName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Restaurant name cannot be empty')
    .isLength({ max: 100 })
    .withMessage('Restaurant name cannot exceed 100 characters'),
  body('phone')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Phone number cannot be empty'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Must be a valid email address')
    .normalizeEmail(),
  body('deliveryFee')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Delivery fee must be a positive number'),
  body('minOrderAmount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Minimum order amount must be a positive number'),
  body('deliveryEnabled')
    .optional()
    .isBoolean()
    .withMessage('deliveryEnabled must be true or false'),
  body('pickupEnabled')
    .optional()
    .isBoolean()
    .withMessage('pickupEnabled must be true or false'),
  body('active')
    .optional()
    .isBoolean()
    .withMessage('active must be true or false')
];

module.exports = {
  updateSettingsValidator
};