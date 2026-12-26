const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env immediately before importing routes or services
dotenv.config({ path: path.join(__dirname, '.env') });

const http = require('http');

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  process.exit(1);
});

const app = require('./src/app');
const connectDB = require('./src/config/db');
const { initSocket } = require('./src/sockets/socketManager');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  // Create native HTTP server wrapping Express
  const server = http.createServer(app);

  // Attach Socket.IO to the shared HTTP server
  const io = initSocket(server);
  app.set('io', io);

  server.listen(PORT, () => {
    console.log(`🚀 Restaurant API & WebSocket Server active on port ${PORT}`);
    console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 API Health: http://localhost:${PORT}/api/health`);
  });

  process.on('unhandledRejection', (err) => {
    console.error('UNHANDLED REJECTION! 💥 Shutting down...');
    console.error(err.name, err.message);
    server.close(() => {
      process.exit(1);
    });
  });

  process.on('SIGTERM', () => {
    console.log('👋 SIGTERM received. Shutting down gracefully...');
    server.close(() => {
      console.log('💥 Process terminated!');
    });
  });
};

startServer();