const normalizeOrigin = (url = '') => String(url || '').trim().replace(/\/+$/, '');

const DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
];

// Matches Vercel production & preview deployment domains (e.g. https://my-app-xyz.vercel.app)
const VERCEL_ORIGIN_REGEX = /^https:\/\/[a-zA-Z0-9-]+\.vercel\.app$/;

const getAllowedOrigins = () => {
  const envOrigins = (
    process.env.FRONTEND_URL || 'https://chatbot-kappa-three-rcq524j2ip.vercel.app'
  )
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(new Set([...envOrigins, ...DEV_ORIGINS]));
};

const isOriginAllowed = (origin) => {
  if (!origin) return true; // Allow non-browser / server-to-server / curl / mobile requests
  const cleanOrigin = normalizeOrigin(origin);
  if (getAllowedOrigins().includes(cleanOrigin)) {
    return true;
  }
  if (VERCEL_ORIGIN_REGEX.test(cleanOrigin)) {
    return true;
  }
  return false;
};

module.exports = {
  normalizeOrigin,
  getAllowedOrigins,
  isOriginAllowed
};
