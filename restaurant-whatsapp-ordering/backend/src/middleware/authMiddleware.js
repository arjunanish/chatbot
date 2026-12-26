const jwt = require('jsonwebtoken');
const User = require('../models/User');
const DeliveryBoy = require('../models/DeliveryBoy');
const Restaurant = require('../models/Restaurant');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { normalizeRole } = require('../utils/roleHelper');

/**
 * Verify JWT stored in HTTP-only cookie (`req.cookies.token`) or Bearer header,
 * re-verify account status in MongoDB, and enforce active subscription & tenant checks.
 */
const verifyToken = asyncHandler(async (req, res, next) => {
  let token = req.cookies?.token || null;

  if (
    !token &&
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(
      new AppError('You are not logged in. Please log in to get access.', 401)
    );
  }

  if (!process.env.JWT_SECRET) {
    return next(new AppError('Server authentication configuration is missing.', 500));
  }

  // 1. Verify token signature and expiration strictly
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Your session has expired. Please log in again.', 401));
    }
    return next(new AppError('Invalid authentication token. Please log in again.', 401));
  }

  // 1b. Enforce Per-Tab Session Isolation when token is bound to a tabSessionId
  if (decoded.tabSessionId) {
    const incomingTabId = req.headers['x-tab-session-id'];
    if (!incomingTabId || String(incomingTabId) !== String(decoded.tabSessionId)) {
      return next(
        new AppError('New browser tab detected. Please sign in to start a session in this tab.', 401)
      );
    }
  }

  const decodedRole = normalizeRole(decoded.role);
  let currentUser = null;

  // 2. Re-fetch account from MongoDB on every request (User or DeliveryBoy)
  if (decodedRole === 'DeliveryBoy') {
    currentUser = await DeliveryBoy.findById(decoded.id);
    if (!currentUser) {
      return next(
        new AppError('The delivery account belonging to this token no longer exists.', 401)
      );
    }
    if (!currentUser.isActive) {
      return next(new AppError('Account is deactivated', 403));
    }
    currentUser.role = 'DeliveryBoy';
  } else {
    currentUser = await User.findById(decoded.id);
    if (!currentUser) {
      return next(
        new AppError('The user account belonging to this token no longer exists.', 401)
      );
    }
    currentUser.role = normalizeRole(currentUser.role);
  }

  // 3. For tenant-bound roles (RestaurantAdmin & DeliveryBoy), enforce tenant + subscription checks
  if (currentUser.role === 'RestaurantAdmin' || currentUser.role === 'DeliveryBoy') {
    if (!currentUser.restaurantId) {
      return next(new AppError('No restaurant profile is associated with this account.', 403));
    }

    const restaurant = await Restaurant.findById(currentUser.restaurantId);
    if (!restaurant) {
      return next(new AppError('The restaurant associated with your account was not found or has been removed.', 404));
    }

    if (!restaurant.isAccessAllowed()) {
      return res.status(403).json({
        status: 'fail',
        code: 'SUBSCRIPTION_EXPIRED',
        message: 'Subscription has expired or access has been suspended by system administrator.',
        data: {
          restaurantName: restaurant.name,
          nextDueDate: restaurant.nextDueDate,
          isManuallySuspended: restaurant.isManuallySuspended,
          status: restaurant.getSubscriptionStatus()
        }
      });
    }

    req.restaurant = restaurant;
    req.restaurantId = restaurant._id;
  }

  req.user = currentUser;
  next();
});

/**
 * Strict RBAC + Tenant Isolation Guard.
 * Supports canonical ('SuperAdmin', 'RestaurantAdmin', 'DeliveryBoy') and legacy role names.
 */
const authorizeRoles = (...roles) => {
  const normalizedAllowed = roles.map((r) => normalizeRole(r));

  return (req, res, next) => {
    const userRole = normalizeRole(req.user?.role);

    if (!req.user || !normalizedAllowed.includes(userRole)) {
      return next(
        new AppError(
          `Access forbidden: Your role (${userRole || 'unassigned'}) is not authorized to access this resource.`,
          403
        )
      );
    }

    // Enforce tenant isolation for RestaurantAdmin and DeliveryBoy
    if (userRole === 'RestaurantAdmin' || userRole === 'DeliveryBoy') {
      if (!req.user.restaurantId) {
        return next(new AppError('Tenant context missing for this account.', 403));
      }

      const tokenRestId = String(req.user.restaurantId);
      const requestedRestId =
        req.params?.restaurantId || req.body?.restaurantId || req.query?.restaurantId;

      if (requestedRestId && String(requestedRestId) !== tokenRestId) {
        return next(
          new AppError('Access denied: Cross-tenant restaurant access is forbidden.', 403)
        );
      }
    }

    next();
  };
};

const protect = verifyToken;
const authorize = authorizeRoles;
const superAdminOnly = authorizeRoles('SuperAdmin');
const restaurantAdminOnly = authorizeRoles('RestaurantAdmin');
const deliveryBoyOnly = authorizeRoles('DeliveryBoy');

module.exports = {
  verifyToken,
  protect,
  authorize,
  authorizeRoles,
  superAdminOnly,
  restaurantAdminOnly,
  deliveryBoyOnly
};
