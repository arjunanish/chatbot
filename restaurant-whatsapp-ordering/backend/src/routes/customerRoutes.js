const express = require('express');
const {
  getCustomers,
  getCustomerById,
  updateCustomer
} = require('../controllers/customerController');
const {
  updateCustomerValidator,
  getCustomerListValidator
} = require('../validators/customerValidator');
const validate = require('../middleware/validateMiddleware');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// All customer management endpoints strictly require Restaurant Admin authentication
router.use(protect, authorize('restaurant_admin'));

router.get('/', getCustomerListValidator, validate, getCustomers);
router.get('/:id', getCustomerById);
router.put('/:id', updateCustomerValidator, validate, updateCustomer);

module.exports = router;
