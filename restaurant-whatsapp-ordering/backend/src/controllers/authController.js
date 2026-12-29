const crypto = require('crypto');
const User = require('../models/User');
const DeliveryBoy = require('../models/DeliveryBoy');
const Restaurant = require('../models/Restaurant');
const generateToken = require('../utils/generateToken');
const { setAuthCookie, clearAuthCookie } = require('../utils/cookieHelper');
const { normalizeRole } = require('../utils/roleHelper');
const ApiResponse = require('../utils/apiResponse');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { sendPasswordResetEmail } = require('../services/emailService');
const { isStrongPassword, PASSWORD_REQUIREMENTS_MSG } = require('../utils/passwordPolicy');
const sanitizeRestaurant = require('../utils/sanitizeRestaurant');

// Check if Initial SuperAdmin Setup is Complete
const checkSetup = asyncHandler(async (req, res) => {
  const superAdminCount = await User.countDocuments({
    role: { $in: ['SuperAdmin', 'super_admin'] }
  });
  return ApiResponse.success(res, 'Setup check complete', {
    hasSuperAdmin: superAdminCount > 0,
    isSetupComplete: superAdminCount > 0
  });
});

// Register First & Only SuperAdmin
const registerSuperAdmin = asyncHandler(async (req, res, next) => {
  const { name, username, email, phone, password } = req.body;

  const existingSuperAdmin = await User.countDocuments({
    role: { $in: ['SuperAdmin', 'super_admin'] }
  });
  if (existingSuperAdmin > 0) {
    return next(new AppError('Super Admin account already exists. Only one software owner account is allowed.', 403));
  }

  if (!name || !username || !email || !phone || !password) {
    return next(new AppError('Please provide all required fields: name, username, email, phone, and password.', 400));
  }

  if (!isStrongPassword(password)) {
    return next(new AppError(PASSWORD_REQUIREMENTS_MSG, 400));
  }

  const cleanUsername = String(username).trim().toLowerCase();
  const cleanEmail = String(email).trim().toLowerCase();

  const existingUser = await User.findOne({
    $or: [{ email: cleanEmail }, { username: cleanUsername }]
  });
  const existingDeliveryBoy = await DeliveryBoy.findOne({ username: cleanUsername });
  if (existingUser || existingDeliveryBoy) {
    return next(new AppError('An account with this username or email already exists.', 400));
  }

  const user = await User.create({
    name: String(name).trim(),
    username: cleanUsername,
    email: cleanEmail,
    phone: String(phone).trim(),
    password,
    role: 'SuperAdmin'
  });

  const tabSessionId =
    (typeof req.headers['x-tab-session-id'] === 'string' && req.headers['x-tab-session-id'].trim()) ||
    (typeof req.body?.tabSessionId === 'string' && req.body.tabSessionId.trim()) ||
    crypto.randomUUID();

  const token = generateToken({
    _id: user._id,
    role: 'SuperAdmin',
    restaurantId: null,
    tabSessionId
  });
  setAuthCookie(res, token, req);

  return ApiResponse.created(res, 'Super Admin registered successfully', {
    tabSessionId,
    user: {
      id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      phone: user.phone,
      role: 'SuperAdmin'
    }
  });
});

// Universal Login across SuperAdmin, RestaurantAdmin, and DeliveryBoy (HTTP-only Cookie JWT)
const login = asyncHandler(async (req, res, next) => {
  const { identifier, email, username, password } = req.body;
  const rawId = identifier || username || email || '';
  const loginId = typeof rawId === 'string' ? rawId.trim().toLowerCase() : '';

  if (!loginId || !password || typeof password !== 'string') {
    return next(new AppError('Please provide username/email and password.', 400));
  }

  // 1. Check User collection (SuperAdmin & RestaurantAdmin)
  let account = await User.findOne({
    $or: [{ email: loginId }, { username: loginId }]
  }).select('+password');

  let accountType = account ? normalizeRole(account.role) : null;

  // 2. If not in User collection, check DeliveryBoy collection by username (or phone)
  if (!account) {
    account = await DeliveryBoy.findOne({
      $or: [{ username: loginId }, { phone: String(rawId || '').trim() }]
    }).select('+password');
    if (account) {
      accountType = 'DeliveryBoy';
    }
  }

  if (!account || !(await account.comparePassword(password))) {
    return next(new AppError('Invalid username/email or password.', 401));
  }

  // 3. Enforce DeliveryBoy active check
  if (accountType === 'DeliveryBoy' && !account.isActive) {
    return next(new AppError('Account is deactivated', 403));
  }

  // 4. For RestaurantAdmin & DeliveryBoy, verify restaurant subscription & kill switch
  let restaurantDoc = null;
  if (accountType === 'RestaurantAdmin' || accountType === 'DeliveryBoy') {
    if (!account.restaurantId) {
      return next(new AppError('No restaurant profile is associated with this account.', 403));
    }

    restaurantDoc = await Restaurant.findById(account.restaurantId);
    if (!restaurantDoc) {
      return next(new AppError('Associated restaurant could not be found.', 404));
    }

    if (!restaurantDoc.isAccessAllowed()) {
      return res.status(403).json({
        status: 'fail',
        code: 'SUBSCRIPTION_EXPIRED',
        message: 'Subscription has expired or access has been suspended. Please contact the system administrator.',
        data: {
          restaurantName: restaurantDoc.name,
          nextDueDate: restaurantDoc.nextDueDate,
          isManuallySuspended: restaurantDoc.isManuallySuspended,
          status: restaurantDoc.getSubscriptionStatus()
        }
      });
    }
  }

  const tabSessionId =
    (typeof req.headers['x-tab-session-id'] === 'string' && req.headers['x-tab-session-id'].trim()) ||
    (typeof req.body?.tabSessionId === 'string' && req.body.tabSessionId.trim()) ||
    crypto.randomUUID();

  const token = generateToken({
    _id: account._id,
    role: accountType,
    restaurantId: account.restaurantId || null,
    tabSessionId
  });

  // Set JWT inside HTTP-only cookie
  setAuthCookie(res, token, req);

  return ApiResponse.success(res, 'Logged in successfully', {
    tabSessionId,
    user: {
      id: account._id,
      name: account.name,
      username: account.username,
      email: account.email || '',
      phone: account.phone,
      role: accountType,
      restaurantId: account.restaurantId || null,
      isActive: accountType === 'DeliveryBoy' ? account.isActive : true
    },
    restaurant: restaurantDoc ? sanitizeRestaurant(restaurantDoc) : null
  });
});

// Logout - Clear HTTP-only Cookie
const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res, req);
  return ApiResponse.success(res, 'Logged out successfully');
});

// Forgot Password - Generates Reset Token & Sends Link via Resend
const forgotPassword = asyncHandler(async (req, res, next) => {
  const { email } = req.body;
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!cleanEmail || !cleanEmail.includes('@')) {
    return next(new AppError('Please provide a valid email address.', 400));
  }

  const genericMessage = 'If an account exists with this email, a reset link has been sent.';
  console.log(`🔍 [Forgot Password] Lookup requested for email: ${cleanEmail}`);

  const user = await User.findOne({ email: cleanEmail });
  if (!user) {
    console.warn(`⚠️ [Forgot Password] User email NOT found in MongoDB: ${cleanEmail}`);
    return ApiResponse.success(res, genericMessage);
  }

  console.log(`✅ [Forgot Password] User found in MongoDB: ${user.name} (@${user.username}, role: ${user.role})`);

  // Generate secure random token and store its SHA-256 hash with 15-minute expiry (link-based reset, not OTP)
  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const frontendBase = (
    process.env.FRONTEND_URL || 'https://chatbot-kappa-three-rcq524j2ip.vercel.app'
  )
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  const resetUrl = `${frontendBase}/reset-password/${rawToken}`;

  try {
    const emailResult = await sendPasswordResetEmail(user.email, resetUrl, user.name);
    console.log(`📧 [Forgot Password] Password reset link email sent to ${user.email}:`, emailResult?.messageId || 'ok');
  } catch (err) {
    console.error(`❌ [Forgot Password] Email send failed for ${user.email}:`, err?.message || err);
    user.resetPasswordToken = null;
    user.resetPasswordExpire = null;
    await user.save({ validateBeforeSave: false });
  }

  return ApiResponse.success(res, genericMessage);
});

// Reset Password with SHA-256 Token Verification
const resetPassword = asyncHandler(async (req, res, next) => {
  const rawToken = typeof req.params.token === 'string' ? req.params.token.trim() : '';
  const { password, newPassword } = req.body;
  const candidatePassword = password || newPassword;

  if (!rawToken) {
    return next(new AppError('Invalid password reset link.', 400));
  }

  if (!candidatePassword) {
    return next(new AppError('Please provide a new password.', 400));
  }

  if (!isStrongPassword(candidatePassword)) {
    return next(new AppError(PASSWORD_REQUIREMENTS_MSG, 400));
  }

  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: new Date() }
  }).select('+resetPasswordToken +resetPasswordExpire');

  if (!user) {
    return next(new AppError('Password reset link is invalid or has expired. Please request a new reset link.', 400));
  }

  user.password = candidatePassword;
  user.resetPasswordToken = null;
  user.resetPasswordExpire = null;
  await user.save();

  console.log(`✅ Password successfully reset via token for user @${user.username}`);

  return ApiResponse.success(res, 'Password reset successfully! You can now sign in with your new password.');
});

// Get Current Logged-in Profile (SuperAdmin, RestaurantAdmin, or DeliveryBoy)
const getMe = asyncHandler(async (req, res) => {
  let restaurant = null;
  if (req.user.restaurantId) {
    const restDoc = await Restaurant.findById(req.user.restaurantId);
    restaurant = sanitizeRestaurant(restDoc);
  }

  const canonicalRole = normalizeRole(req.user.role);

  return ApiResponse.success(res, 'Profile retrieved successfully', {
    user: {
      id: req.user._id,
      name: req.user.name,
      username: req.user.username,
      email: req.user.email || '',
      phone: req.user.phone,
      role: canonicalRole,
      restaurantId: req.user.restaurantId || null,
      isActive: canonicalRole === 'DeliveryBoy' ? req.user.isActive : true,
      createdAt: req.user.createdAt
    },
    restaurant
  });
});

// Change Logged-in User Password (supports SuperAdmin, RestaurantAdmin, and DeliveryBoy)
const changePassword = asyncHandler(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return next(new AppError('Please provide both current and new passwords.', 400));
  }

  if (!isStrongPassword(newPassword)) {
    return next(new AppError(PASSWORD_REQUIREMENTS_MSG, 400));
  }

  const canonicalRole = normalizeRole(req.user.role);
  const Model = canonicalRole === 'DeliveryBoy' ? DeliveryBoy : User;

  const account = await Model.findById(req.user._id).select('+password');
  if (!account) {
    return next(new AppError('Account not found.', 404));
  }

  const isMatch = await account.comparePassword(currentPassword);
  if (!isMatch) {
    return next(new AppError('Current password is incorrect.', 400));
  }

  account.password = newPassword;
  await account.save();

  return ApiResponse.success(res, 'Password changed successfully');
});

module.exports = {
  checkSetup,
  registerSuperAdmin,
  login,
  logout,
  forgotPassword,
  resetPassword,
  getMe,
  changePassword
};
