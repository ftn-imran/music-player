import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { AUDIO_DIR, COVERS_DIR, AVATARS_DIR, deleteUploadedFile } from '../config/storage.js';
import ApiError from '../utils/ApiError.js';

const ALLOWED_AUDIO_MAP = {
  '.mp3': ['audio/mpeg', 'audio/mp3'],
  '.wav': ['audio/wav', 'audio/x-wav', 'audio/wave'],
  '.ogg': ['audio/ogg', 'application/ogg'],
  '.m4a': ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  '.aac': ['audio/aac', 'audio/x-aac'],
  '.flac': ['audio/flac', 'audio/x-flac'],
};

const ALLOWED_IMAGE_MAP = {
  '.jpg': ['image/jpeg', 'image/jpg'],
  '.jpeg': ['image/jpeg', 'image/jpg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
};

const readFileHeader = (filePath, length = 16) => {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buffer, 0, length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
    }
  }
};

const hasValidMagicBytes = (file) => {
  const ext = path.extname(file.filename || file.originalname || '').toLowerCase();
  const buf = readFileHeader(file.path, 16);
  if (buf.length < 4) return false;

  if (file.fieldname === 'cover' || file.fieldname === 'avatar') {
    if (ext === '.jpg' || ext === '.jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (ext === '.png') {
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    }
    if (ext === '.webp') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  }

  if (file.fieldname === 'audio') {
    if (ext === '.mp3') {
      // Allow ID3v2 header OR raw MPEG audio frame sync (handles VBR/CBR MP3 without ID3)
      const isId3 = buf.subarray(0, 3).toString('ascii') === 'ID3';
      const isMpegSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
      return isId3 || isMpegSync;
    }
    if (ext === '.wav') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    }
    if (ext === '.ogg') {
      return buf.subarray(0, 4).toString('ascii') === 'OggS';
    }
    if (ext === '.flac') {
      return buf.subarray(0, 4).toString('ascii') === 'fLaC';
    }
    if (ext === '.m4a') {
      return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    }
    if (ext === '.aac') {
      const isAdts = buf[0] === 0xff && (buf[1] & 0xf6) === 0xf0;
      const isFtyp = buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
      return isAdts || isFtyp;
    }
    return false;
  }

  return false;
};

const collectUploadedFiles = (req) => {
  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    Object.values(req.files).forEach((group) => {
      if (Array.isArray(group)) files.push(...group);
    });
  }
  return files;
};

export const validateUploadedMagicBytes = (req, res, next) => {
  const files = collectUploadedFiles(req);
  if (files.length === 0) return next();

  try {
    for (const file of files) {
      if (!hasValidMagicBytes(file)) {
        files.forEach((f) => deleteUploadedFile(f));
        return next(
          new ApiError(
            400,
            `Uploaded file "${file.originalname}" failed content signature verification.`
          )
        );
      }
    }
    return next();
  } catch (err) {
    files.forEach((f) => deleteUploadedFile(f));
    return next(
      new ApiError(400, 'Could not verify uploaded file content signature.')
    );
  }
};

const getValidatedExt = (file) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (file.fieldname === 'audio') {
    return ALLOWED_AUDIO_MAP[ext] ? ext : '.mp3';
  }
  return ALLOWED_IMAGE_MAP[ext] ? ext : '.jpg';
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'audio') {
      cb(null, AUDIO_DIR);
    } else if (file.fieldname === 'avatar') {
      cb(null, AVATARS_DIR);
    } else if (file.fieldname === 'cover') {
      cb(null, COVERS_DIR);
    } else {
      cb(new ApiError(400, `Unexpected upload field: ${file.fieldname}`), '');
    }
  },
  filename: (req, file, cb) => {
    const ext = getValidatedExt(file);
    const base = path.basename(file.originalname || 'media', path.extname(file.originalname || ''));
    const safeName = base
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    cb(null, `${safeName || 'media'}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase();

  if (file.fieldname === 'audio') {
    const allowedMimes = ALLOWED_AUDIO_MAP[ext];
    if (allowedMimes && allowedMimes.includes(mime)) {
      return cb(null, true);
    }
    return cb(
      new ApiError(
        400,
        'Only valid MP3, WAV, OGG, M4A, AAC, or FLAC audio files are allowed'
      ),
      false
    );
  }

  if (file.fieldname === 'cover' || file.fieldname === 'avatar') {
    const allowedMimes = ALLOWED_IMAGE_MAP[ext];
    if (allowedMimes && allowedMimes.includes(mime)) {
      return cb(null, true);
    }
    return cb(
      new ApiError(400, 'Only JPG, JPEG, PNG, or WEBP image files are allowed'),
      false
    );
  }

  return cb(new ApiError(400, `Unexpected upload field: ${file.fieldname}`), false);
};

// For song uploads (audio up to 50MB; cover image enforced at <=2MB immediately in controller)
export const uploadMedia = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024,
    files: 2,
  },
});

// Strict 2MB limit for image-only endpoints (avatars, covers)
export const uploadImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
  },
});