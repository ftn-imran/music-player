import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOAD_ROOT = path.join(__dirname, '../../uploads');
export const AUDIO_DIR = path.join(UPLOAD_ROOT, 'audio');
export const COVERS_DIR = path.join(UPLOAD_ROOT, 'covers');
export const AVATARS_DIR = path.join(UPLOAD_ROOT, 'avatars');

// Ensure all local storage directories exist on server boot
export const initLocalStorage = () => {
  [UPLOAD_ROOT, AUDIO_DIR, COVERS_DIR, AVATARS_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
  console.log('Local Storage Directories Ready:', UPLOAD_ROOT);
};

// Build public URL for locally stored files
export const getLocalFileUrl = (req, folder, filename) => {
  if (!filename) return '';
  const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/uploads/${folder}/${filename}`;
};

/**
 * Safely deletes a locally stored file from disk when an entity is updated or deleted.
 * Prevents path traversal outside UPLOAD_ROOT.
 */
export const deleteLocalFile = (fileUrlOrPath) => {
  try {
    if (!fileUrlOrPath || typeof fileUrlOrPath !== 'string') return;

    let relativePath = '';
    const uploadsMarker = '/uploads/';
    const markerIdx = fileUrlOrPath.indexOf(uploadsMarker);

    if (markerIdx !== -1) {
      relativePath = fileUrlOrPath.substring(markerIdx + uploadsMarker.length);
    } else if (!fileUrlOrPath.startsWith('http')) {
      relativePath = fileUrlOrPath.replace(/^\/+/, '');
    } else {
      return;
    }

    const resolvedPath = path.resolve(UPLOAD_ROOT, relativePath);

    // Prevent directory traversal outside UPLOAD_ROOT
    if (!resolvedPath.startsWith(path.resolve(UPLOAD_ROOT))) {
      return;
    }

    if (fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile()) {
      fs.unlinkSync(resolvedPath);
    }
  } catch (error) {
    console.error('Failed to delete local file:', error.message);
  }
};

// Convenience helper to delete multiple files in one call
export const deleteLocalFiles = (urls = []) => {
  urls.filter(Boolean).forEach((url) => deleteLocalFile(url));
};