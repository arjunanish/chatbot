const { body, param, query } = require('express-validator');

const updateCustomerValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid customer ID'),
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Name cannot be empty')
    .isLength({ max: 60 })
    .withMessage('Name cannot exceed 60 characters'),
  body('address')
    .optional()
    .isObject()
    .withMessage('Address must be an object'),
  body('address.fullAddress')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Full address cannot be empty'),
  body('active')
    .optional()
    .isBoolean()
    .withMessage('Active must be a boolean')
];

const getCustomerListValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('search')
    .optional()
    .trim()
];

module.exports = {
  updateCustomerValidator,
  getCustomerListValidator
};