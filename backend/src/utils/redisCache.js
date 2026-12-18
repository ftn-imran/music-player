import { redisClient, isRedisConnected } from '../config/redis.js';

const DEFAULT_EXPIRATION = 3600;

export const getOrSetCache = async (key, cb, ttl = DEFAULT_EXPIRATION) => {
  if (!isRedisConnected || !redisClient) {
    return await cb();
  }

  try {
    const cachedData = await redisClient.get(key);
    if (cachedData) {
      return JSON.parse(cachedData);
    }

    const freshData = await cb();
    await redisClient.setEx(key, ttl, JSON.stringify(freshData));
    return freshData;
  } catch (error) {
    console.warn('Redis getOrSetCache error:', error.message);
    return await cb();
  }
};

export const invalidateCache = async (pattern = '*') => {
  if (!isRedisConnected || !redisClient) return;

  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (error) {
    console.warn('Redis invalidateCache error:', error.message);
  }
};