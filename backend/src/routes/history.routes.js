import { Router } from 'express';
import {
  recordPlayHistory,
  getUserPlayHistory,
  clearUserPlayHistory,
  removeHistoryEntry,
} from '../controllers/history.controller.js';
import { verifyJWT, optionalVerifyJWT } from '../middlewares/auth.middleware.js';
import { historyWriteRateLimiter } from '../middlewares/rateLimit.middleware.js';

const router = Router();

// Records stream for both registered users and anonymous guests
router.post('/', historyWriteRateLimiter, optionalVerifyJWT, recordPlayHistory);

// Authenticated personal listening history management
router.get('/', verifyJWT, getUserPlayHistory);
router.delete('/', verifyJWT, clearUserPlayHistory);
router.delete('/:id', verifyJWT, removeHistoryEntry);

export default router;