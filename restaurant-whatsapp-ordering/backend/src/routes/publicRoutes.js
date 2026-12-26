const express = require('express');
const {
  getPublicRestaurantMenu,
  createPublicOrder
} = require('../controllers/publicController');

const router = express.Router();

// Unauthenticated Public Customer Ordering Endpoints
router.get('/restaurant/:restaurantId/menu', getPublicRestaurantMenu);
router.post('/orders', createPublicOrder);

module.exports = router;
