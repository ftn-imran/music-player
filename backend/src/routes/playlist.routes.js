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
import {
  uploadImage,
  validateUploadedMagicBytes,
} from '../middlewares/upload.middleware.js';

const router = Router();

router.use(verifyJWT);

router.get('/', getUserPlaylists);
router.post('/', uploadImage.single('cover'), validateUploadedMagicBytes, createPlaylist);
router.get('/:id', getPlaylistById);
router.put('/:id', uploadImage.single('cover'), validateUploadedMagicBytes, updatePlaylist);
router.post('/:id/songs', addSongToPlaylist);
router.delete('/:id/songs/:songId', removeSongFromPlaylist);
router.delete('/:id', deletePlaylist);

export default router;