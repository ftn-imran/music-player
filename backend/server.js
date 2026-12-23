import 'dotenv/config';
import mongoose from 'mongoose';

import app from './src/app.js';
import { validateEnv } from './src/config/env.js';
import connectDB from './src/config/db.js';
import { connectRedis, redisClient } from './src/config/redis.js';
import { initLocalStorage } from './src/config/storage.js';
import { seedSuperAdmin } from './src/config/seedSuperAdmin.js';

const PORT = process.env.PORT || 5000;
let server = null;
let shuttingDown = false;

const shutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out after 10s; forcing exit.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections?.();
      });
    }
    if (redisClient?.isOpen) {
      try {
        await redisClient.quit();
      } catch (redisErr) {
        console.warn('Redis quit failed during shutdown; disconnecting:', redisErr.message);
        redisClient.disconnect?.();
      }
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    clearTimeout(forceTimer);
    process.exit(0);
  } catch (error) {
    clearTimeout(forceTimer);
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
};

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  shutdown('uncaughtException');
});

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

const startServer = async () => {
  try {
    validateEnv();
    initLocalStorage();
    await connectDB();
    await connectRedis();
    await seedSuperAdmin();

    server = app.listen(PORT, () => {
      console.log(
        `SonicWave API running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
      );
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
};

startServer();