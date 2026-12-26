const { body, param, query } = require('express-validator');

const createOrderValidator = [
  body('whatsappId')
    .trim()
    .notEmpty()
    .withMessage('WhatsApp ID is required'),
  body('orderType')
    .optional()
    .isIn(['delivery', 'pickup'])
    .withMessage('orderType must be either delivery or pickup'),
  body('deliveryAddress')
    .if(body('orderType').equals('delivery'))
    .trim()
    .notEmpty()
    .withMessage('Delivery address is required for delivery orders'),
  body('paymentMethod')
    .optional()
    .isIn(['cod', 'online'])
    .withMessage('paymentMethod must be either cod or online')
];

const updateOrderStatusValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid order ID'),
  body('status')
    .isIn([
      'pending',
      'confirmed',
      'preparing',
      'ready',
      'out_for_delivery',
      'delivered',
      'cancelled'
    ])
    .withMessage('Invalid order status value'),
  body('note')
    .optional()
    .trim()
];

const getOrdersQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('status')
    .optional()
    .isIn([
      'all',
      'pending',
      'confirmed',
      'preparing',
      'ready',
      'out_for_delivery',
      'delivered',
      'cancelled'
    ])
    .withMessage('Invalid status filter')
];

module.exports = {
  createOrderValidator,
  updateOrderStatusValidator,
  getOrdersQueryValidator
};