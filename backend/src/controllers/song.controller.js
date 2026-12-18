import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import Song from '../models/Song.model.js';
import User from '../models/User.model.js';
import Artist from '../models/Artist.model.js';
import { AUDIO_DIR } from '../config/storage.js';
import { getOrSetCache } from '../utils/redisCache.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';

export const getAllSongs = async (req, res, next) => {
  try {
    const { genre, search, limit = 50 } = req.query;
    const filter = {};

    if (genre && genre !== 'All') {
      filter.genre = genre;
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      const matchingArtists = await Artist.find({
        name: { $regex: q, $options: 'i' },
      }).select('_id');
      const artistIds = matchingArtists.map((a) => a._id);

      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { genre: { $regex: q, $options: 'i' } },
        { artist: { $in: artistIds } },
      ];
    }

    const songs = await Song.find(filter)
      .populate('artist', 'name avatarUrl verified bio')
      .populate('album', 'title coverUrl releaseYear')
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 50, 300))
      .lean();

    res.status(200).json(new ApiResponse(200, songs, 'Songs fetched successfully'));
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
          .populate('artist', 'name avatarUrl verified bio')
          .populate('album', 'title coverUrl')
          .sort({ playsCount: -1, createdAt: -1 })
          .limit(30)
          .lean();
      },
      600
    );

    res.status(200).json(new ApiResponse(200, songs, 'Trending songs fetched'));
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

    const filePath = path.join(AUDIO_DIR, song.audioFileName);
    if (!fs.existsSync(filePath)) {
      throw new ApiError(404, 'Audio file not found on local server disk');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (isNaN(start) || start >= fileSize || end >= fileSize) {
        res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const chunksize = end - start + 1;
      const file = fs.createReadStream(filePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'audio/mpeg',
      };

      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'audio/mpeg',
      };
      res.writeHead(200, head);
      fs.createReadStream(filePath).pipe(res);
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
      user.likedSongs.unshift(songId);
    }

    await user.save({ validateBeforeSave: false });
    const populatedUser = await User.findById(req.user._id).populate({
      path: 'likedSongs',
      populate: ['artist', 'album'],
    });

    res.status(200).json(
      new ApiResponse(
        200,
        { liked: !isLiked, likedSongs: populatedUser.likedSongs },
        isLiked ? 'Removed from Liked Songs' : 'Added to Liked Songs'
      )
    );
  } catch (error) {
    next(error);
  }
};