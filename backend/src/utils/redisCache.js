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
  } catch (error) {
    console.warn('Redis get error (falling back to DB):', error.message);
  }

  const freshData = await cb();

  try {
    if (isRedisConnected && redisClient) {
      await redisClient.setEx(key, ttl, JSON.stringify(freshData));
    }
  } catch (error) {
    console.warn('Redis setEx error:', error.message);
  }

  return freshData;
};

export const invalidateCache = async (pattern = '*') => {
  if (!isRedisConnected || !redisClient) return;

  try {
    const batch = [];
    for await (const key of redisClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      batch.push(key);
      if (batch.length >= 100) {
        await redisClient.del(batch);
        batch.length = 0;
      }
    }
    if (batch.length > 0) {
      await redisClient.del(batch);
    }
  } catch (error) {
    console.warn('Redis invalidateCache error:', error.message);
  }
};

export const countRedisKeys = async (pattern = '*') => {
  if (!isRedisConnected || !redisClient) return 0;

  try {
    let count = 0;
    for await (const _key of redisClient.scanIterator({ MATCH: pattern, COUNT: 200 })) {
      count += 1;
    }
    return count;
  } catch (error) {
    console.warn('Redis countRedisKeys error:', error.message);
    return 0;
  }
};