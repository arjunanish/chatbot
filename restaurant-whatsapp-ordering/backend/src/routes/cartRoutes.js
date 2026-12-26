const express = require('express');
const {
  getCart,
  addItem,
  updateQuantity,
  clearCart
} = require('../controllers/cartController');
const {
  addItemValidator,
  updateQuantityValidator
} = require('../validators/cartValidator');
const validate = require('../middleware/validateMiddleware');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Cart endpoints strictly require Restaurant Admin authentication & tenant isolation
router.use(protect, authorize('restaurant_admin'));

router.get('/:whatsappId', getCart);
router.post('/add', addItemValidator, validate, addItem);
router.put('/update', updateQuantityValidator, validate, updateQuantity);
router.delete('/:whatsappId/clear', clearCart);

module.exports = router;
