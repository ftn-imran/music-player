import Album from '../models/Album.model.js';
import Artist from '../models/Artist.model.js';
import Genre from '../models/Genre.model.js';
import { getOrSetCache } from '../utils/redisCache.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';

export const getAllAlbums = async (req, res, next) => {
  try {
    const albums = await getOrSetCache('albums:all', async () => {
      return await Album.find()
        .populate('artist', 'name avatarUrl verified')
        .populate({
          path: 'songs',
          populate: { path: 'artist', select: 'name avatarUrl' },
        })
        .sort({ createdAt: -1 })
        .lean();
    });

    res.status(200).json(new ApiResponse(200, albums, 'Albums fetched successfully'));
  } catch (error) {
    next(error);
  }
};

export const getAlbumById = async (req, res, next) => {
  try {
    const album = await Album.findById(req.params.id)
      .populate('artist', 'name avatarUrl verified bio')
      .populate({
        path: 'songs',
        populate: [
          { path: 'artist', select: 'name avatarUrl verified bio' },
          { path: 'album', select: 'title coverUrl' },
        ],
      });

    if (!album) {
      throw new ApiError(404, 'Album not found');
    }

    res.status(200).json(new ApiResponse(200, album, 'Album details fetched'));
  } catch (error) {
    next(error);
  }
};

export const getAllArtists = async (req, res, next) => {
  try {
    const artists = await Artist.find().sort({ name: 1 }).lean();
    res.status(200).json(new ApiResponse(200, artists, 'Artists fetched'));
  } catch (error) {
    next(error);
  }
};

export const getAllGenres = async (req, res, next) => {
  try {
    const genres = await getOrSetCache('genres:all', async () => {
      return await Genre.find().sort({ name: 1 }).lean();
    });
    res.status(200).json(new ApiResponse(200, genres, 'Genres fetched'));
  } catch (error) {
    next(error);
  }
};