import { redisClient, isRedisConnected } from '../config/redis.js';
import ApiResponse from '../utils/ApiResponse.js';

export const checkCache = (keyPrefix) => async (req, res, next) => {
  if (!isRedisConnected || !redisClient) {
    return next();
  }

  try {
    const queryKey = JSON.stringify(req.query || {});
    const cacheKey = `${keyPrefix}:${req.originalUrl}:${queryKey}`;

    const cachedData = await redisClient.get(cacheKey);
    if (cachedData) {
      return res
        .status(200)
        .json(new ApiResponse(200, JSON.parse(cachedData), 'Data fetched from Redis cache'));
    }

    req.cacheKey = cacheKey;
    next();
  } catch (error) {
    next();
  }
};