const express = require('express');
const {
  getFullMenu,
  getMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem
} = require('../controllers/menuController');
const {
  createMenuItemValidator,
  updateMenuItemValidator
} = require('../validators/menuValidator');
const validate = require('../middleware/validateMiddleware');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// All menu endpoints strictly require Restaurant Admin authentication & tenant isolation
router.use(protect, authorize('restaurant_admin'));

router.get('/full-menu', getFullMenu);
router.get('/', getMenuItems);
router.get('/:id', getMenuItemById);
router.post('/', createMenuItemValidator, validate, createMenuItem);
router.put('/:id', updateMenuItemValidator, validate, updateMenuItem);
router.delete('/:id', deleteMenuItem);

module.exports = router;
