import { Router } from 'express';
import {
  getAllSongs,
  getTrendingSongs,
  streamSong,
  toggleLikeSong,
} from '../controllers/song.controller.js';
import { recordPlayHistory } from '../controllers/history.controller.js';
import { verifyJWT, optionalVerifyJWT } from '../middlewares/auth.middleware.js';
import {
  historyWriteRateLimiter,
  streamRateLimiter,
} from '../middlewares/rateLimit.middleware.js';

const router = Router();

router.get('/', getAllSongs);
router.get('/trending', getTrendingSongs);
router.get('/stream/:id', streamRateLimiter, streamSong);
router.post('/:id/play', historyWriteRateLimiter, optionalVerifyJWT, recordPlayHistory);
router.post('/:id/like', verifyJWT, toggleLikeSong);

export default router;