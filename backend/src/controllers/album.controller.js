import mongoose from 'mongoose';
import Album from '../models/Album.model.js';
import Artist from '../models/Artist.model.js';
import Genre from '../models/Genre.model.js';
import { getOrSetCache } from '../utils/redisCache.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import {
  serializeAlbum,
  serializeArtist,
  serializeGenre,
  SONG_INTERNAL_EXCLUSION,
  ARTIST_REF_FIELDS,
} from '../utils/serializers.js';

export const getAllAlbums = async (req, res, next) => {
  try {
    const albums = await getOrSetCache('albums:all', async () => {
      return await Album.find()
        .populate('artist', 'name avatarUrl verified')
        .populate({
          path: 'songs',
          select: SONG_INTERNAL_EXCLUSION,
          populate: { path: 'artist', select: 'name avatarUrl' },
        })
        .sort({ createdAt: -1 })
        .lean();
    });

    res
      .status(200)
      .json(new ApiResponse(200, (albums || []).map(serializeAlbum), 'Albums fetched successfully'));
  } catch (error) {
    next(error);
  }
};

export const getAlbumById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid album ID');
    }

    const album = await Album.findById(req.params.id)
      .populate('artist', ARTIST_REF_FIELDS)
      .populate({
        path: 'songs',
        select: SONG_INTERNAL_EXCLUSION,
        populate: [
          { path: 'artist', select: ARTIST_REF_FIELDS },
          { path: 'album', select: 'title coverUrl' },
        ],
      });

    if (!album) {
      throw new ApiError(404, 'Album not found');
    }

    res
      .status(200)
      .json(new ApiResponse(200, serializeAlbum(album), 'Album details fetched'));
  } catch (error) {
    next(error);
  }
};

export const getAllArtists = async (req, res, next) => {
  try {
    const artists = await Artist.find().sort({ name: 1 }).lean();
    res
      .status(200)
      .json(new ApiResponse(200, artists.map(serializeArtist), 'Artists fetched'));
  } catch (error) {
    next(error);
  }
};

export const getAllGenres = async (req, res, next) => {
  try {
    const genres = await getOrSetCache('genres:all', async () => {
      return await Genre.find().sort({ name: 1 }).lean();
    });
    res
      .status(200)
      .json(new ApiResponse(200, (genres || []).map(serializeGenre), 'Genres fetched'));
  } catch (error) {
    next(error);
  }
};