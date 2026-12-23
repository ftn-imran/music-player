import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import Song from '../models/Song.model.js';
import User from '../models/User.model.js';
import Artist from '../models/Artist.model.js';
import { AUDIO_DIR, isPathWithinDir } from '../config/storage.js';
import { getOrSetCache } from '../utils/redisCache.js';
import { escapeRegex } from '../utils/validators.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import {
  serializeSong,
  SONG_INTERNAL_EXCLUSION,
  ARTIST_REF_FIELDS,
  ALBUM_REF_FIELDS,
} from '../utils/serializers.js';

const AUDIO_MIME_BY_EXT = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
};

export const getAllSongs = async (req, res, next) => {
  try {
    const { genre, search, limit = 50 } = req.query;
    const filter = {};

    if (genre !== undefined && genre !== '' && genre !== 'All') {
      if (typeof genre !== 'string') {
        throw new ApiError(400, 'Invalid genre query parameter');
      }
      const cleanGenre = genre.trim();
      if (cleanGenre && cleanGenre !== 'All') {
        filter.genre = cleanGenre;
      }
    }

    if (search && typeof search === 'string' && search.trim()) {
      const escaped = escapeRegex(search.trim());
      const matchingArtists = await Artist.find({
        name: { $regex: escaped, $options: 'i' },
      }).select('_id');
      const artistIds = matchingArtists.map((a) => a._id);

      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { genre: { $regex: escaped, $options: 'i' } },
        { artist: { $in: artistIds } },
      ];
    }

    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 300));
    const songs = await Song.find(filter)
      .select(SONG_INTERNAL_EXCLUSION)
      .populate('artist', ARTIST_REF_FIELDS)
      .populate('album', 'title coverUrl releaseYear')
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    res
      .status(200)
      .json(new ApiResponse(200, songs.map(serializeSong), 'Songs fetched successfully'));
  } catch (error) {
    next(error);
  }
};

export const getTrendingSongs = async (req, res, next) => {
  try {
    const songs = await getOrSetCache(
      'songs:trending',
      async () => {
        return await Song.find()
          .select(SONG_INTERNAL_EXCLUSION)
          .populate('artist', ARTIST_REF_FIELDS)
          .populate('album', 'title coverUrl')
          .sort({ playsCount: -1, createdAt: -1 })
          .limit(30)
          .lean();
      },
      600
    );

    res
      .status(200)
      .json(new ApiResponse(200, (songs || []).map(serializeSong), 'Trending songs fetched'));
  } catch (error) {
    next(error);
  }
};

export const streamSong = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid track ID');
    }

    const song = await Song.findById(req.params.id);
    if (!song) throw new ApiError(404, 'Track not found');

    const safeFileName = path.basename(String(song.audioFileName || ''));
    const filePath = path.join(AUDIO_DIR, safeFileName);
    if (!safeFileName || !isPathWithinDir(filePath, AUDIO_DIR) || !fs.existsSync(filePath)) {
      throw new ApiError(404, 'Audio file not found on local server disk');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(safeFileName).toLowerCase();
    const contentType = AUDIO_MIME_BY_EXT[ext] || 'audio/mpeg';
    const etag = `W/"${fileSize}-${Math.floor(stat.mtimeMs)}"`;
    const lastModified = stat.mtime.toUTCString();
    const range = req.headers.range;
    const isHead = req.method === 'HEAD';

    // Public intentionally unauthenticated audio stream headers
    const commonHeaders = {
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
      ETag: etag,
      'Last-Modified': lastModified,
      'Content-Type': contentType,
    };

    // Conditional 304 check for non-range requests
    if (!range && req.headers['if-none-match'] === etag) {
      res.writeHead(304, {
        'Cache-Control': commonHeaders['Cache-Control'],
        ETag: etag,
        'Last-Modified': lastModified,
      });
      return res.end();
    }

    const pipeFile = (stream) => {
      stream.on('error', (err) => {
        console.error('Audio stream error:', err.message);
        if (!res.headersSent) {
          res.status(500).end();
        } else {
          res.destroy(err);
        }
      });
      res.on('close', () => {
        if (!stream.destroyed) {
          stream.destroy();
        }
      });
      stream.pipe(res);
    };

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (!match) {
        res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const [, startStr, endStr] = match;
      let start;
      let end;

      if (startStr === '' && endStr !== '') {
        // Suffix byte range: bytes=-500
        const suffixLength = parseInt(endStr, 10);
        if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
          res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
          return;
        }
        start = Math.max(fileSize - suffixLength, 0);
        end = fileSize - 1;
      } else {
        start = parseInt(startStr, 10);
        end = endStr !== '' ? parseInt(endStr, 10) : fileSize - 1;
      }

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= fileSize ||
        start > end
      ) {
        res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      end = Math.min(end, fileSize - 1);
      const chunksize = end - start + 1;
      const head = {
        ...commonHeaders,
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Content-Length': chunksize,
      };

      res.writeHead(206, head);
      if (isHead) return res.end();
      pipeFile(fs.createReadStream(filePath, { start, end }));
    } else {
      const head = {
        ...commonHeaders,
        'Content-Length': fileSize,
      };
      res.writeHead(200, head);
      if (isHead) return res.end();
      pipeFile(fs.createReadStream(filePath));
    }
  } catch (error) {
    next(error);
  }
};

export const toggleLikeSong = async (req, res, next) => {
  try {
    const songId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(songId)) {
      throw new ApiError(400, 'Invalid track ID');
    }

    const user = await User.findById(req.user._id);
    if (!user) throw new ApiError(404, 'User not found');

    const isLiked = user.likedSongs.some((id) => id.toString() === songId);
    if (isLiked) {
      user.likedSongs = user.likedSongs.filter((id) => id.toString() !== songId);
    } else {
      const exists = await Song.exists({ _id: songId });
      if (!exists) throw new ApiError(404, 'Track not found');
      user.likedSongs.unshift(songId);
    }

    await user.save({ validateBeforeSave: false });
    const populatedUser = await User.findById(req.user._id).populate({
      path: 'likedSongs',
      select: SONG_INTERNAL_EXCLUSION,
      populate: [
        { path: 'artist', select: ARTIST_REF_FIELDS },
        { path: 'album', select: ALBUM_REF_FIELDS },
      ],
    });

    res.status(200).json(
      new ApiResponse(
        200,
        {
          liked: !isLiked,
          likedSongs: (populatedUser?.likedSongs || [])
            .filter(Boolean)
            .map(serializeSong),
        },
        isLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs'
      )
    );
  } catch (error) {
    next(error);
  }
};