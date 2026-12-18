import { Router } from 'express';
import {
  createPlaylist,
  updatePlaylist,
  getUserPlaylists,
  getPlaylistById,
  addSongToPlaylist,
  removeSongFromPlaylist,
  deletePlaylist,
} from '../controllers/playlist.controller.js';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { uploadMedia } from '../middlewares/upload.middleware.js';

const router = Router();

router.use(verifyJWT);

router.get('/', getUserPlaylists);
router.post('/', uploadMedia.single('cover'), createPlaylist);
router.get('/:id', getPlaylistById);
router.put('/:id', uploadMedia.single('cover'), updatePlaylist);
router.post('/:id/songs', addSongToPlaylist);
router.delete('/:id/songs/:songId', removeSongFromPlaylist);
router.delete('/:id', deletePlaylist);

export default router;