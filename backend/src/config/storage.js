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
  const rawBaseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
  const baseUrl = String(rawBaseUrl).replace(/\/+$/, '');
  return `${baseUrl}/uploads/${folder}/${filename}`;
};

const getConfiguredBaseUrl = () => {
  const raw = String(process.env.BASE_URL || '').trim();
  return raw ? raw.replace(/\/+$/, '') : '';
};

// Dynamically rewrite local /uploads/(audio|covers|avatars)/... URLs onto process.env.BASE_URL
// so media stored while running on localhost stays portable on Oracle Cloud or behind Nginx/Cloudflare.
export const normalizeMediaUrl = (value) => {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  const baseUrl = getConfiguredBaseUrl();
  if (trimmed.startsWith('/uploads/')) {
    return baseUrl ? `${baseUrl}${trimmed}` : trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (/^\/uploads\/(?:audio|covers|avatars)\//i.test(parsed.pathname)) {
        return baseUrl
          ? `${baseUrl}${parsed.pathname}${parsed.search}${parsed.hash}`
          : trimmed;
      }
    } catch {
      return trimmed;
    }
  }

  return trimmed;
};

const isPathInsideRoot = (candidatePath, rootDir) => {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedCandidate = path.resolve(candidatePath);
  const rootPrefix = resolvedRoot.endsWith(path.sep)
    ? resolvedRoot
    : `${resolvedRoot}${path.sep}`;

  if (process.platform === 'win32') {
    return resolvedCandidate.toLowerCase().startsWith(rootPrefix.toLowerCase());
  }
  return resolvedCandidate.startsWith(rootPrefix);
};

export const isPathWithinDir = isPathInsideRoot;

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

    // Strip query string / hash fragment before decoding & resolving
    const cleanRelative = relativePath.split(/[?#]/)[0];
    let decodedRelative = cleanRelative;
    try {
      decodedRelative = decodeURIComponent(cleanRelative);
    } catch {
      return;
    }

    const resolvedPath = path.resolve(UPLOAD_ROOT, decodedRelative);

    // Prevent directory traversal outside UPLOAD_ROOT (including prefix siblings like uploads-evil)
    if (!isPathInsideRoot(resolvedPath, UPLOAD_ROOT)) {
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

// Safe helper to delete a Multer-uploaded file directly by its absolute disk path
export const deleteUploadedFile = (file) => {
  try {
    if (!file?.path) return;
    if (!isPathInsideRoot(file.path, UPLOAD_ROOT)) return;
    if (fs.existsSync(file.path) && fs.statSync(file.path).isFile()) {
      fs.unlinkSync(file.path);
    }
  } catch (error) {
    console.error('Failed to delete uploaded temp file:', error.message);
  }
};