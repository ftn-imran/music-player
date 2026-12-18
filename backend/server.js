import 'dotenv/config';

import app from './src/app.js';
import { validateEnv } from './src/config/env.js';
import connectDB from './src/config/db.js';
import { connectRedis } from './src/config/redis.js';
import { initLocalStorage } from './src/config/storage.js';
import { seedSuperAdmin } from './src/config/seedSuperAdmin.js';

const PORT = process.env.PORT || 5000;

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

const startServer = async () => {
  try {
    validateEnv();
    initLocalStorage();
    await connectDB();
    await connectRedis();
    await seedSuperAdmin();

    app.listen(PORT, () => {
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