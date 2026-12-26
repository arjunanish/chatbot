const express = require('express');
const {
  getDeliveryBoys,
  createDeliveryBoy,
  toggleDeliveryBoyActive,
  deleteDeliveryBoy,
  assignOrderDeliveryBoy,
  getMyOrders,
  updateDeliveryOrderStatus
} = require('../controllers/deliveryController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// DeliveryBoy Portal Routes (strictly DeliveryBoy + selective deliveryBoyId + restaurantId isolation)
router.get('/my-orders', verifyToken, authorizeRoles('DeliveryBoy'), getMyOrders);
router.get('/orders', verifyToken, authorizeRoles('DeliveryBoy'), getMyOrders);
router.patch('/orders/:orderId/status', verifyToken, authorizeRoles('DeliveryBoy'), updateDeliveryOrderStatus);

// RestaurantAdmin Management & Assignment Routes (strictly RestaurantAdmin + tenant isolated)
router.get('/boys', verifyToken, authorizeRoles('RestaurantAdmin'), getDeliveryBoys);
router.post('/boys', verifyToken, authorizeRoles('RestaurantAdmin'), createDeliveryBoy);
router.patch('/boys/:id/toggle-active', verifyToken, authorizeRoles('RestaurantAdmin'), toggleDeliveryBoyActive);
router.delete('/boys/:id', verifyToken, authorizeRoles('RestaurantAdmin'), deleteDeliveryBoy);
router.patch('/orders/:orderId/assign', verifyToken, authorizeRoles('RestaurantAdmin'), assignOrderDeliveryBoy);

module.exports = router;
