const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const { generalLimiter } = require('./middleware/rateLimiter');
const globalErrorHandler = require('./middleware/errorMiddleware');
const AppError = require('./utils/appError');
const { isOriginAllowed } = require('./utils/corsConfig');
const apiRoutes = require('./routes');

const app = express();

// 1. Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.set('trust proxy', 1);

// 2. CORS Configuration with Credentials (HTTP-only Cookies, Vercel & local dev)
app.use(
  cors({
    origin: function (origin, callback) {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new AppError('Blocked by CORS policy: Origin not authorized.', 403));
    },
    credentials: true
  })
);

// 3. Parse HTTP-only cookies
app.use(cookieParser());

// 4. Public Uptime Healthcheck (before rate limiter so external cron pings succeed reliably)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date()
  });
});

// 5. Apply general rate limiting
app.use('/api', generalLimiter);

// 6. Body parser with rawBody capture for Meta X-Hub-Signature-256 verification
app.use(
  express.json({
    limit: '100kb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// 7. Data sanitization against NoSQL query injection (preserve Meta's dotted hub.* params on /api/webhook)
app.use((req, res, next) => {
  if (req.path.startsWith('/api/webhook')) {
    return next();
  }
  return mongoSanitize()(req, res, next);
});

// 8. Mount API Routes
app.use('/api', apiRoutes);

// 9. API 404 handler (keep API errors as JSON)
app.use('/api', (req, res, next) => {
  next(new AppError(`Cannot find ${req.originalUrl} on this server!`, 404));
});

// 10. Serve built frontend SPA for direct browser navigation (e.g. /order/:restaurantId) if dist exists
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');
const frontendIndexHtml = path.join(frontendDistDir, 'index.html');
if (fs.existsSync(frontendIndexHtml)) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/health' || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(frontendIndexHtml);
  });
}

// 11. Unhandled routes fallback
app.use((req, res, next) => {
  next(new AppError(`Cannot find ${req.originalUrl} on this server!`, 404));
});

// 12. Global Centralized Error Handler
app.use(globalErrorHandler);

module.exports = app;
