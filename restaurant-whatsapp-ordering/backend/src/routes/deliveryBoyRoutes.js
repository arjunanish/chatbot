const express = require('express');
const {
  getDeliveryBoys,
  createDeliveryBoy,
  toggleDeliveryBoyActive,
  deleteDeliveryBoy
} = require('../controllers/deliveryController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Strictly RestaurantAdmin + tenant isolated
router.use(verifyToken, authorizeRoles('RestaurantAdmin'));

router.post('/', createDeliveryBoy);
router.get('/', getDeliveryBoys);
router.put('/:id/toggle-status', toggleDeliveryBoyActive);
router.delete('/:id', deleteDeliveryBoy);

module.exports = router;
