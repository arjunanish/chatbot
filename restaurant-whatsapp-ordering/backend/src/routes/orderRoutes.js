const express = require('express');
const {
  createOrder,
  getOrderHistory,
  getOrders,
  getOrderById,
  updateOrderStatus,
  getDashboardStats
} = require('../controllers/orderController');
const {
  createOrderValidator,
  updateOrderStatusValidator,
  getOrdersQueryValidator
} = require('../validators/orderValidator');
const validate = require('../middleware/validateMiddleware');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// All order endpoints strictly require Restaurant Admin authentication & tenant isolation
router.use(protect, authorize('restaurant_admin'));

router.post('/', createOrderValidator, validate, createOrder);
router.get('/dashboard-stats', getDashboardStats);
router.get('/history', getOrderHistory);
router.get('/', getOrdersQueryValidator, validate, getOrders);
router.get('/:id', getOrderById);
router.patch('/:id/status', updateOrderStatusValidator, validate, updateOrderStatus);

module.exports = router;
