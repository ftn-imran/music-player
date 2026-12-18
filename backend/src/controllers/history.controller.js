import crypto from 'crypto';
import mongoose from 'mongoose';
import PlayHistory from '../models/PlayHistory.model.js';
import Song from '../models/Song.model.js';
import User from '../models/User.model.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import { invalidateCache } from '../utils/redisCache.js';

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

// POST /api/history -> Record stream with cooldown deduplication
export const recordPlayHistory = async (req, res, next) => {
  try {
    const songId = req.body.songId || req.params.id;
    if (!songId || !mongoose.Types.ObjectId.isValid(songId)) {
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

    // Check if this user/guest already logged this exact song within the cooldown window
    const recentMatchQuery = isRegistered
      ? { user: req.user._id, song: song._id, playedAt: { $gte: cooldownThreshold } }
      : { user: null, guestId, song: song._id, playedAt: { $gte: cooldownThreshold } };

    const existingRecentEntry = await PlayHistory.findOne(recentMatchQuery).sort({
      playedAt: -1,
    });

    if (existingRecentEntry) {
      existingRecentEntry.playedAt = now;
      await existingRecentEntry.save();

      return res.status(200).json(
        new ApiResponse(
          200,
          { playsCount: song.playsCount, deduplicated: true },
          'Play timestamp refreshed'
        )
      );
    }

    // Genuine new stream: insert PlayHistory document and increment Song playsCount
    await PlayHistory.create({
      user: isRegistered ? req.user._id : null,
      guestId,
      song: song._id,
      playedAt: now,
    });

    song.playsCount = (song.playsCount || 0) + 1;
    await song.save({ validateBeforeSave: false });

    // Keep authenticated user's quick recentlyPlayed array synchronized
    if (isRegistered) {
      const user = await User.findById(req.user._id);
      if (user) {
        user.recentlyPlayed = user.recentlyPlayed.filter(
          (item) => item.song.toString() !== song._id.toString()
        );
        user.recentlyPlayed.unshift({ song: song._id, playedAt: now });
        user.recentlyPlayed = user.recentlyPlayed.slice(0, 30);
        await user.save({ validateBeforeSave: false });
      }
    }

    await invalidateCache('songs:trending*');
    await invalidateCache('admin:stats*');

    res.status(201).json(
      new ApiResponse(
        201,
        { playsCount: song.playsCount, deduplicated: false },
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
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const entries = await PlayHistory.find({ user: req.user._id })
      .sort({ playedAt: -1 })
      .limit(limit)
      .populate({
        path: 'song',
        populate: [
          { path: 'artist', select: 'name avatarUrl verified bio' },
          { path: 'album', select: 'title coverUrl releaseYear' },
        ],
      })
      .lean();

    const validEntries = entries.filter((item) => item.song !== null);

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

    res
      .status(200)
      .json(new ApiResponse(200, null, 'History entry removed'));
  } catch (error) {
    next(error);
  }
};