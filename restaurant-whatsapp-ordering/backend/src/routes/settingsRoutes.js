const express = require('express');
const { getSettings, updateSettings } = require('../controllers/settingsController');
const { updateSettingsValidator } = require('../validators/settingsValidator');
const validate = require('../middleware/validateMiddleware');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Settings endpoints strictly require Restaurant Admin authentication
router.use(protect, authorize('restaurant_admin'));

router.get('/', getSettings);
router.put('/', updateSettingsValidator, validate, updateSettings);

module.exports = router;
