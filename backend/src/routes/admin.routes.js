import { Router } from 'express';
import {
  getDashboardStats,
  checkTrackTitle,
  uploadSong,
  updateSong,
  deleteSong,
  createArtist,
  updateArtist,
  deleteArtist,
  createAlbum,
  updateAlbum,
  deleteAlbum,
  getAllUsers,
  updateUserRoleOrStatus,
  deleteUserBySuperAdmin,
  flushRedisCache,
} from '../controllers/admin.controller.js';
import {
  verifyJWT,
  verifyAdminOrSuperAdmin,
  verifySuperAdmin,
} from '../middlewares/auth.middleware.js';
import { uploadMedia } from '../middlewares/upload.middleware.js';

const router = Router();

// Every route requires a valid JWT + at least 'admin' role
router.use(verifyJWT, verifyAdminOrSuperAdmin);

// Dashboard Analytics & Read Access
router.get('/stats', getDashboardStats);
router.get('/users', getAllUsers);
router.get('/songs/check-title', checkTrackTitle);
router.post('/cache/flush', verifySuperAdmin, flushRedisCache);

// Songs: Admin & Super Admin can Create/Edit; ONLY Super Admin can Delete
router.post(
  '/songs',
  uploadMedia.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
  ]),
  uploadSong
);
router.put(
  '/songs/:id',
  uploadMedia.fields([{ name: 'cover', maxCount: 1 }]),
  updateSong
);
router.delete('/songs/:id', verifySuperAdmin, deleteSong);

// Artists: Admin & Super Admin can Create/Edit; ONLY Super Admin can Delete
router.post('/artists', uploadMedia.single('avatar'), createArtist);
router.put('/artists/:id', uploadMedia.single('avatar'), updateArtist);
router.delete('/artists/:id', verifySuperAdmin, deleteArtist);

// Albums: Admin & Super Admin can Create/Edit; ONLY Super Admin can Delete
router.post('/albums', uploadMedia.single('cover'), createAlbum);
router.put('/albums/:id', uploadMedia.single('cover'), updateAlbum);
router.delete('/albums/:id', verifySuperAdmin, deleteAlbum);

// User Role Management & Deletion: Strictly Super Admin Only
router.patch('/users/:id', verifySuperAdmin, updateUserRoleOrStatus);
router.delete('/users/:id', verifySuperAdmin, deleteUserBySuperAdmin);

export default router;