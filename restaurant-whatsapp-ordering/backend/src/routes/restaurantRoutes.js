const express = require('express');
const { toggleBot } = require('../controllers/settingsController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Strictly RestaurantAdmin + tenant isolated
router.use(verifyToken, authorizeRoles('RestaurantAdmin'));

router.put('/toggle-bot', toggleBot);

module.exports = router;
