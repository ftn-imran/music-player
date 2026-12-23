import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.routes.js';
import songRoutes from './routes/song.routes.js';
import albumRoutes from './routes/album.routes.js';
import playlistRoutes from './routes/playlist.routes.js';
import historyRoutes from './routes/history.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { apiRateLimiter } from './middlewares/rateLimit.middleware.js';
import ApiError from './utils/ApiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Configurable proxy hop count (1 for Nginx alone, 2 for Cloudflare -> Nginx unless real_ip_header is set)
const trustProxyHops =
  process.env.TRUST_PROXY_HOPS !== undefined && process.env.TRUST_PROXY_HOPS !== ''
    ? Math.max(0, Math.min(Number(process.env.TRUST_PROXY_HOPS) || 0, 10))
    : 1;
app.set('trust proxy', trustProxyHops);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const normalizeOrigin = (url) => (url ? url.replace(/\/+$/, '') : '');

const getAllowedOrigins = () => {
  const prodOrigins = [
    normalizeOrigin(process.env.CLIENT_URL),
    normalizeOrigin(process.env.ADMIN_URL),
  ];

  const devOrigins =
    process.env.NODE_ENV === 'production'
      ? []
      : [
          'http://localhost:5173',
          'http://127.0.0.1:5173',
          'http://localhost:5174',
          'http://127.0.0.1:5174',
        ];

  return [...prodOrigins, ...devOrigins].filter(Boolean);
};

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || getAllowedOrigins().includes(normalizeOrigin(origin))) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-guest-id', 'x-app-portal'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Enforce Origin check on cookie-authenticated mutations when COOKIE_SAMESITE=none
const isCrossSiteCookieMode =
  String(process.env.COOKIE_SAMESITE || 'lax').toLowerCase() === 'none';

app.use((req, res, next) => {
  if (
    isCrossSiteCookieMode &&
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    !req.header('Authorization')
  ) {
    const origin = req.header('Origin');
    if (origin && !getAllowedOrigins().includes(normalizeOrigin(origin))) {
      return next(new ApiError(403, 'Forbidden: Cross-site request blocked'));
    }
  }
  next();
});

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// Serve locally stored media files (audio, covers, avatars) with sandbox CSP
const uploadsPath = path.join(__dirname, '../uploads');
app.use(
  '/uploads',
  express.static(uploadsPath, {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    },
  })
);

// General API rate limit ceiling before mounting route handlers
app.use('/api', apiRateLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/songs', songRoutes);
app.use('/api/albums', albumRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/admin', adminRoutes);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', storage: 'Local Disk', timestamp: new Date() });
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;