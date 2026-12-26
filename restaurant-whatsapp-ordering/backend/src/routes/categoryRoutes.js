const express = require('express');
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory
} = require('../controllers/categoryController');
const {
  createCategoryValidator,
  updateCategoryValidator
} = require('../validators/categoryValidator');
const validate = require('../middleware/validateMiddleware');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// All category endpoints strictly require Restaurant Admin authentication & tenant isolation
router.use(protect, authorize('restaurant_admin'));

router.get('/', getCategories);
router.post('/', createCategoryValidator, validate, createCategory);
router.put('/:id', updateCategoryValidator, validate, updateCategory);
router.delete('/:id', deleteCategory);

module.exports = router;
