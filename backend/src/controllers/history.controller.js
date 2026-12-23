import crypto from 'crypto';
import mongoose from 'mongoose';
import PlayHistory from '../models/PlayHistory.model.js';
import Song from '../models/Song.model.js';
import User from '../models/User.model.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import { redisClient, isRedisConnected } from '../config/redis.js';
import { invalidateCache } from '../utils/redisCache.js';
import {
  serializeHistoryEntry,
  SONG_INTERNAL_EXCLUSION,
  ARTIST_REF_FIELDS,
} from '../utils/serializers.js';

// Prevent duplicate history entries and inflated play counts within 90 seconds
const PLAY_COOLDOWN_MS = 90 * 1000;

const getGuestIdentifier = (req) => {
  const clientVisitorId = req.header('x-guest-id');
  const rawIdentifier =
    clientVisitorId || `${req.ip || 'unknown'}-${req.header('user-agent') || ''}`;
  return crypto
    .createHash('sha256')
    .update(rawIdentifier)
    .digest('hex')
    .slice(0, 24);
};

// POST /api/history -> Record stream with atomic Redis NX lock + DB unique bucket fallback
export const recordPlayHistory = async (req, res, next) => {
  try {
    const songId = req.body.songId || req.params.id;
    if (!songId || typeof songId !== 'string' || !mongoose.Types.ObjectId.isValid(songId)) {
      throw new ApiError(400, 'A valid songId is required');
    }

    const song = await Song.findById(songId);
    if (!song) {
      throw new ApiError(404, 'Track not found');
    }

    const now = new Date();
    const cooldownThreshold = new Date(now.getTime() - PLAY_COOLDOWN_MS);
    const isRegistered = Boolean(req.user);
    const guestId = isRegistered ? null : getGuestIdentifier(req);
    const actorKey = isRegistered ? `u:${req.user._id}` : `g:${guestId}`;

    const recentMatchQuery = isRegistered
      ? { user: req.user._id, song: song._id, playedAt: { $gte: cooldownThreshold } }
      : { user: null, guestId, song: song._id, playedAt: { $gte: cooldownThreshold } };

    // 1. Acquire atomic 90s Redis cooldown lock when Redis is connected
    let acquiredRedisLock = false;
    let redisLockChecked = false;
    if (isRedisConnected && redisClient) {
      try {
        const lockKey = `play:lock:${actorKey}:${song._id}`;
        const result = await redisClient.set(lockKey, '1', {
          NX: true,
          PX: PLAY_COOLDOWN_MS,
        });
        redisLockChecked = true;
        acquiredRedisLock = result === 'OK';
      } catch (redisErr) {
        console.warn('Redis play lock failed, falling back to DB bucket:', redisErr.message);
      }
    }

    if (redisLockChecked && !acquiredRedisLock) {
      await PlayHistory.findOneAndUpdate(
        recentMatchQuery,
        { $set: { playedAt: now } },
        { sort: { playedAt: -1 } }
      );
      return res.status(200).json(
        new ApiResponse(
          200,
          { playsCount: song.playsCount, deduplicated: true },
          'Play timestamp refreshed'
        )
      );
    }

    // 2. DB fallback rolling-window check + sparse unique time-bucket index prevents concurrent double-counts
    const refreshedEntry = await PlayHistory.findOneAndUpdate(
      recentMatchQuery,
      { $set: { playedAt: now } },
      { sort: { playedAt: -1 } }
    );

    if (refreshedEntry) {
      return res.status(200).json(
        new ApiResponse(
          200,
          { playsCount: song.playsCount, deduplicated: true },
          'Play timestamp refreshed'
        )
      );
    }

    const bucketSlot = Math.floor(now.getTime() / PLAY_COOLDOWN_MS);
    const dedupeBucket = `${actorKey}:${song._id}:${bucketSlot}`;

    try {
      await PlayHistory.create({
        user: isRegistered ? req.user._id : null,
        guestId,
        song: song._id,
        playedAt: now,
        dedupeBucket,
      });
    } catch (createErr) {
      if (createErr?.code === 11000) {
        await PlayHistory.findOneAndUpdate(
          { dedupeBucket },
          { $set: { playedAt: now } }
        );
        return res.status(200).json(
          new ApiResponse(
            200,
            { playsCount: song.playsCount, deduplicated: true },
            'Play timestamp refreshed'
          )
        );
      }
      throw createErr;
    }

    // Genuine new stream: atomically increment playsCount
    const updatedSong = await Song.findByIdAndUpdate(
      song._id,
      { $inc: { playsCount: 1 } },
      { new: true }
    );

    // Keep authenticated user's quick recentlyPlayed array synchronized
    if (isRegistered) {
      const user = await User.findById(req.user._id);
      if (user) {
        user.recentlyPlayed = (user.recentlyPlayed || []).filter(
          (item) => item?.song && item.song.toString() !== song._id.toString()
        );
        user.recentlyPlayed.unshift({ song: song._id, playedAt: now });
        user.recentlyPlayed = user.recentlyPlayed.slice(0, 30);
        await user.save({ validateBeforeSave: false });
      }
    }

    await invalidateCache('songs:trending*');

    res.status(201).json(
      new ApiResponse(
        201,
        {
          playsCount: updatedSong?.playsCount ?? (song.playsCount || 0) + 1,
          deduplicated: false,
        },
        'Stream recorded'
      )
    );
  } catch (error) {
    next(error);
  }
};

// GET /api/history -> Fetch authenticated user's play history with timestamps
export const getUserPlayHistory = async (req, res, next) => {
  try {
    const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 100));
    const entries = await PlayHistory.find({ user: req.user._id })
      .sort({ playedAt: -1 })
      .limit(limit)
      .populate({
        path: 'song',
        select: SONG_INTERNAL_EXCLUSION,
        populate: [
          { path: 'artist', select: ARTIST_REF_FIELDS },
          { path: 'album', select: 'title coverUrl releaseYear' },
        ],
      })
      .lean();

    const validEntries = entries
      .filter((item) => item.song !== null)
      .map(serializeHistoryEntry);

    res
      .status(200)
      .json(new ApiResponse(200, validEntries, 'Play history fetched'));
  } catch (error) {
    next(error);
  }
};

// DELETE /api/history -> Clear all play history for the authenticated user
export const clearUserPlayHistory = async (req, res, next) => {
  try {
    await PlayHistory.deleteMany({ user: req.user._id });
    await User.findByIdAndUpdate(req.user._id, {
      $set: { recentlyPlayed: [] },
    });

    res
      .status(200)
      .json(new ApiResponse(200, null, 'Listening history cleared'));
  } catch (error) {
    next(error);
  }
};

// DELETE /api/history/:id -> Remove a single play history item
export const removeHistoryEntry = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid history entry ID');
    }

    const deleted = await PlayHistory.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deleted) {
      throw new ApiError(404, 'History entry not found');
    }

    // Keep recentlyPlayed in sync if no newer play entry remains for this song
    const stillExists = await PlayHistory.exists({
      user: req.user._id,
      song: deleted.song,
    });
    if (!stillExists) {
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { recentlyPlayed: { song: deleted.song } },
      });
    }

    res
      .status(200)
      .json(new ApiResponse(200, null, 'History entry removed'));
  } catch (error) {
    next(error);
  }
};