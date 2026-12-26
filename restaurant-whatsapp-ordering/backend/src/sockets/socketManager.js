const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { normalizeRole } = require('../utils/roleHelper');
const { isOriginAllowed } = require('../utils/corsConfig');

let io = null;

/**
 * Parse raw Cookie header string into a key-value map.
 */
const parseCookies = (cookieHeader = '') => {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch (e) {
        cookies[key] = val;
      }
    }
  });

  return cookies;
};

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: function (origin, callback) {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Socket CORS: Origin not authorized'));
        }
      },
      methods: ['GET', 'POST', 'PATCH'],
      credentials: true
    }
  });

  // Authenticate every Socket.io connection using HTTP-only JWT cookie
  io.use((socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = cookies.token;

      if (!token) {
        return next(new Error('Authentication error: No session cookie provided'));
      }

      if (!process.env.JWT_SECRET) {
        return next(new Error('Server configuration error: JWT_SECRET missing'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Verify per-tab session ID if bound in token and provided by client handshake
      if (decoded.tabSessionId) {
        const handshakeTabId =
          socket.handshake.auth?.tabSessionId ||
          socket.handshake.headers?.['x-tab-session-id'];
        if (handshakeTabId && String(handshakeTabId) !== String(decoded.tabSessionId)) {
          return next(new Error('Authentication error: Tab session mismatch'));
        }
      }

      socket.user = {
        id: decoded.id,
        role: normalizeRole(decoded.role),
        restaurantId: decoded.restaurantId || null,
        tabSessionId: decoded.tabSessionId || null
      };

      return next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid or expired session token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`⚡ Authenticated socket connected: ${socket.id} (${socket.user?.role})`);

    // Automatically join the authenticated tenant's room
    if (socket.user?.restaurantId) {
      socket.join(`restaurant_${socket.user.restaurantId}`);
      console.log(`🏢 Socket ${socket.id} joined room restaurant_${socket.user.restaurantId}`);
    }

    // Explicit join_restaurant handler (strictly enforces tenant match unless SuperAdmin)
    socket.on('join_restaurant', (restaurantId) => {
      if (!restaurantId) return;
      if (
        socket.user?.role === 'SuperAdmin' ||
        String(socket.user?.restaurantId) === String(restaurantId)
      ) {
        socket.join(`restaurant_${restaurantId}`);
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Staff client disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io has not been initialized!');
  }
  return io;
};

// Event Dispatchers (strictly room-scoped per restaurantId)
const emitNewOrder = (order) => {
  if (io && order?.restaurantId) {
    io.to(`restaurant_${order.restaurantId}`).emit('order:created', order);
  }
};

const emitOrderStatusUpdated = (order) => {
  if (io && order?.restaurantId) {
    io.to(`restaurant_${order.restaurantId}`).emit('order:status_updated', order);
  }
};

const emitBotStatusUpdated = (restaurantId, isBotActive) => {
  if (io && restaurantId) {
    io.to(`restaurant_${restaurantId}`).emit('restaurant:bot_status_updated', {
      restaurantId: String(restaurantId),
      isBotActive: Boolean(isBotActive)
    });
  }
};

const disconnectUserSockets = (userId) => {
  if (!io || !userId) return 0;
  let disconnectedCount = 0;
  for (const sock of io.sockets.sockets.values()) {
    if (String(sock.user?.id) === String(userId)) {
      sock.emit('account:deactivated', { message: 'Account is deactivated' });
      sock.disconnect(true);
      disconnectedCount += 1;
    }
  }
  return disconnectedCount;
};

module.exports = {
  initSocket,
  getIO,
  emitNewOrder,
  emitOrderStatusUpdated,
  emitBotStatusUpdated,
  disconnectUserSockets
};
