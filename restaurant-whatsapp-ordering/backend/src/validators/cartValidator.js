const { body, param } = require('express-validator');

const addItemValidator = [
  body('whatsappId')
    .trim()
    .notEmpty()
    .withMessage('whatsappId is required'),
  body('menuItemId')
    .isMongoId()
    .withMessage('Valid menuItemId is required'),
  body('quantity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1')
];

const updateQuantityValidator = [
  body('whatsappId')
    .trim()
    .notEmpty()
    .withMessage('whatsappId is required'),
  body('menuItemId')
    .isMongoId()
    .withMessage('Valid menuItemId is required'),
  body('quantity')
    .isInt({ min: 0 })
    .withMessage('Quantity must be an integer >= 0')
];

module.exports = {
  addItemValidator,
  updateQuantityValidator
};