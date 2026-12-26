const jwt = require('jsonwebtoken');
const { normalizeRole } = require('./roleHelper');

const generateToken = (userOrId, role = null, restaurantId = null, tabSessionId = null) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required to sign tokens.');
  }

  let id = userOrId;
  let userRole = role;
  let userRestaurantId = restaurantId;
  let userTabSessionId = tabSessionId;

  if (typeof userOrId === 'object' && userOrId !== null) {
    id = userOrId._id || userOrId.id;
    userRole = userOrId.role || role;
    userRestaurantId = userOrId.restaurantId || restaurantId;
    userTabSessionId = userOrId.tabSessionId || tabSessionId;
  }

  const canonicalRole = normalizeRole(userRole);

  const payload = {
    id: id ? id.toString() : undefined,
    role: canonicalRole || undefined,
    restaurantId: userRestaurantId ? userRestaurantId.toString() : undefined,
    tabSessionId: userTabSessionId ? String(userTabSessionId) : undefined
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

module.exports = generateToken;
