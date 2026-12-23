import { createClient } from 'redis';

let redisClient = null;
let isRedisConnected = false;

const connectRedis = async () => {
  if (!process.env.REDIS_URL) {
    console.warn('REDIS_URL not provided in .env; running without Redis cache.');
    return;
  }

  try {
    redisClient = createClient({
      url: process.env.REDIS_URL,
    });

    redisClient.on('error', (err) => {
      isRedisConnected = false;
      console.warn('Redis Client Warning (DB fallback active):', err.message);
    });

    redisClient.on('ready', () => {
      isRedisConnected = true;
      console.log('Redis Connected: Successfully');
    });

    redisClient.on('reconnecting', () => {
      isRedisConnected = false;
    });

    redisClient.on('end', () => {
      isRedisConnected = false;
    });

    await redisClient.connect();
  } catch (error) {
    isRedisConnected = false;
    console.warn('Redis connection skipped, running with MongoDB fallback:', error.message);
  }
};

export { redisClient, isRedisConnected, connectRedis };