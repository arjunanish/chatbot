const express = require('express');
const mongoose = require('mongoose');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/appError');

// Sub-route imports
const authRoutes = require('./authRoutes');
const superAdminRoutes = require('./superAdminRoutes');
const settingsRoutes = require('./settingsRoutes');
const categoryRoutes = require('./categoryRoutes');
const menuRoutes = require('./menuRoutes');
const customerRoutes = require('./customerRoutes');
const cartRoutes = require('./cartRoutes');
const orderRoutes = require('./orderRoutes');
const deliveryRoutes = require('./deliveryRoutes');
const deliveryBoyRoutes = require('./deliveryBoyRoutes');
const restaurantRoutes = require('./restaurantRoutes');
const publicRoutes = require('./publicRoutes');
const webhookRoutes = require('./webhookRoutes');

const router = express.Router();

// Mount Sub-routes
router.use('/auth', authRoutes);
router.use('/super-admin', superAdminRoutes);
router.use('/superadmin', superAdminRoutes);
router.use('/restaurant', restaurantRoutes);
router.use('/settings', settingsRoutes);
router.use('/categories', categoryRoutes);
router.use('/menu', menuRoutes);
router.use('/customers', customerRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/delivery', deliveryRoutes);
router.use('/delivery-boys', deliveryBoyRoutes);
router.use('/public', publicRoutes);
router.use('/webhook', webhookRoutes);

// Healthcheck
router.get('/health', (req, res) => {
  const dbStatusMap = {
    0: 'Disconnected',
    1: 'Connected',
    2: 'Connecting',
    3: 'Disconnecting'
  };

  const dbState = mongoose.connection.readyState;

  return ApiResponse.success(res, 'Restaurant WhatsApp Ordering API is operational', {
    environment: process.env.NODE_ENV || 'development',
    serverTime: new Date().toISOString(),
    database: {
      status: dbStatusMap[dbState] || 'Unknown',
      readyState: dbState,
      name: mongoose.connection.name || 'Not Connected'
    }
  });
});

// Diagnostic route
router.get('/test-error', asyncHandler(async (req, res, next) => {
  throw new AppError('This is a test operational error handled by global error middleware.', 400);
}));

module.exports = router;