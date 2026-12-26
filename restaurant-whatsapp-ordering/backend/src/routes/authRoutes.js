const express = require('express');
const {
  checkSetup,
  registerSuperAdmin,
  login,
  logout,
  forgotPassword,
  resetPassword,
  getMe,
  changePassword
} = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const { authLimiter, loginLimiter, otpLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.get('/check-setup', checkSetup);
router.post('/register-super-admin', authLimiter, registerSuperAdmin);
router.post('/login', loginLimiter, login);
router.post('/logout', logout);
router.post('/forgot-password', otpLimiter, forgotPassword);
router.post('/reset-password/:token', authLimiter, resetPassword);
router.get('/me', verifyToken, getMe);
router.put('/change-password', verifyToken, changePassword);

module.exports = router;
