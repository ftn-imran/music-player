import multer from 'multer';
import path from 'path';
import { AUDIO_DIR, COVERS_DIR, AVATARS_DIR } from '../config/storage.js';
import ApiError from '../utils/ApiError.js';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'audio') {
      cb(null, AUDIO_DIR);
    } else if (file.fieldname === 'avatar') {
      cb(null, AVATARS_DIR);
    } else {
      cb(null, COVERS_DIR);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeName = file.originalname
      .replace(ext, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .slice(0, 40);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    cb(null, `${safeName || 'media'}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'audio') {
    const allowedAudio = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedAudio.includes(ext) || file.mimetype.startsWith('audio/')) {
      return cb(null, true);
    }
    return cb(new ApiError(400, 'Only MP3, WAV, OGG, M4A, or FLAC audio files are allowed'), false);
  }

  if (['cover', 'avatar'].includes(file.fieldname)) {
    if (file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    return cb(new ApiError(400, 'Only JPG, PNG, or WEBP image files are allowed'), false);
  }

  cb(null, true);
};

export const uploadMedia = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max for audio; images enforced at 2MB inside controllers
  },
});