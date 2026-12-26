const express = require('express');
const {
  getStats,
  getRestaurants,
  getRestaurantById,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  addPayment,
  toggleSuspend
} = require('../controllers/superAdminController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Strict Super Admin RBAC Enforcement
router.use(protect, authorize('super_admin'));

// Super Admin Overview KPI Stats
router.get('/stats', getStats);

// Restaurant Management CRUD
router.get('/restaurants', getRestaurants);
router.post('/restaurants', createRestaurant);
router.get('/restaurants/:id', getRestaurantById);
router.put('/restaurants/:id', updateRestaurant);
router.delete('/restaurants/:id', deleteRestaurant);

// Billing & Access Switches
router.post('/restaurants/:id/payments', addPayment);
router.post('/restaurants/:id/toggle-suspend', toggleSuspend);

module.exports = router;
