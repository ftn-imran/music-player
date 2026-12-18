import { Router } from 'express';
import {
  getAllAlbums,
  getAlbumById,
  getAllArtists,
  getAllGenres,
} from '../controllers/album.controller.js';

const router = Router();

router.get('/', getAllAlbums);
router.get('/artists', getAllArtists);
router.get('/genres', getAllGenres);
router.get('/:id', getAlbumById);

export default router;