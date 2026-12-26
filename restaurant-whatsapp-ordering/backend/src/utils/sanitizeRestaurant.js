/**
 * Masks sensitive Meta WhatsApp access tokens before sending restaurant
 * objects in API responses to frontend clients.
 */
const sanitizeRestaurant = (restaurantDoc) => {
  if (!restaurantDoc) return null;

  const obj = typeof restaurantDoc.toObject === 'function' ? restaurantDoc.toObject() : { ...restaurantDoc };

  const rawToken = typeof obj.whatsappAccessToken === 'string' ? obj.whatsappAccessToken.trim() : '';
  const hasAccessToken = rawToken.length > 0;
  const masked = hasAccessToken
    ? rawToken.length > 4
      ? `****${rawToken.slice(-4)}`
      : '****'
    : '';

  delete obj.whatsappAccessToken;
  if (obj.whatsapp && typeof obj.whatsapp === 'object') {
    const legacyObj = { ...obj.whatsapp };
    delete legacyObj.accessToken;
    obj.whatsapp = legacyObj;
  }

  obj.hasAccessToken = hasAccessToken;
  obj.whatsappAccessTokenMasked = masked;

  return obj;
};

module.exports = sanitizeRestaurant;
