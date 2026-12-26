/**
 * Canonical role normalization supporting both legacy snake_case roles
 * in existing DB records ('super_admin', 'restaurant_admin') and canonical
 * PascalCase roles ('SuperAdmin', 'RestaurantAdmin', 'DeliveryBoy').
 */
const ROLE_MAP = {
  super_admin: 'SuperAdmin',
  superadmin: 'SuperAdmin',
  restaurant_admin: 'RestaurantAdmin',
  restaurantadmin: 'RestaurantAdmin',
  delivery_boy: 'DeliveryBoy',
  deliveryboy: 'DeliveryBoy'
};

const normalizeRole = (role) => {
  if (!role || typeof role !== 'string') return '';
  const key = role.trim().toLowerCase();
  return ROLE_MAP[key] || role.trim();
};

const getRoleDashboardPath = (role) => {
  switch (normalizeRole(role)) {
    case 'SuperAdmin':
      return '/superadmin';
    case 'RestaurantAdmin':
      return '/admin';
    case 'DeliveryBoy':
      return '/delivery';
    default:
      return '/login';
  }
};

module.exports = {
  normalizeRole,
  getRoleDashboardPath
};
