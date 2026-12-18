import Playlist from '../models/Playlist.model.js';
import { getLocalFileUrl, deleteLocalFile } from '../config/storage.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';

export const createPlaylist = async (req, res, next) => {
  try {
    const { name, description, isPublic = true } = req.body;
    if (!name || !name.trim()) {
      throw new ApiError(400, 'Playlist name is required');
    }

    if (req.file && req.file.size > 2 * 1024 * 1024) {
      deleteLocalFile(getLocalFileUrl(req, 'covers', req.file.filename));
      throw new ApiError(400, 'Playlist cover image must be less than 2MB');
    }

    const coverUrl = req.file
      ? getLocalFileUrl(req, 'covers', req.file.filename)
      : '';

    const playlist = await Playlist.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      coverUrl,
      isPublic,
      owner: req.user._id,
      songs: [],
    });

    res.status(201).json(new ApiResponse(201, playlist, 'Playlist created successfully'));
  } catch (error) {
    next(error);
  }
};

export const updatePlaylist = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const playlist = await Playlist.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found or you do not have permission to edit it');
    }

    if (req.file) {
      if (req.file.size > 2 * 1024 * 1024) {
        deleteLocalFile(getLocalFileUrl(req, 'covers', req.file.filename));
        throw new ApiError(400, 'Playlist cover image must be less than 2MB');
      }
      if (playlist.coverUrl) {
        deleteLocalFile(playlist.coverUrl);
      }
      playlist.coverUrl = getLocalFileUrl(req, 'covers', req.file.filename);
    }

    if (name && name.trim()) {
      playlist.name = name.trim();
    }
    if (description !== undefined) {
      playlist.description = description.trim();
    }

    await playlist.save();

    const updated = await Playlist.findById(playlist._id)
      .populate('owner', 'name avatarUrl')
      .populate({
        path: 'songs',
        populate: ['artist', 'album'],
      });

    res.status(200).json(new ApiResponse(200, updated, 'Playlist updated successfully'));
  } catch (error) {
    next(error);
  }
};

export const getUserPlaylists = async (req, res, next) => {
  try {
    const playlists = await Playlist.find({ owner: req.user._id })
      .populate({
        path: 'songs',
        populate: ['artist', 'album'],
      })
      .sort({ createdAt: -1 });

    res.status(200).json(new ApiResponse(200, playlists, 'User playlists fetched'));
  } catch (error) {
    next(error);
  }
};

export const getPlaylistById = async (req, res, next) => {
  try {
    const playlist = await Playlist.findById(req.params.id)
      .populate('owner', 'name avatarUrl')
      .populate({
        path: 'songs',
        populate: ['artist', 'album'],
      });

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found');
    }

    res.status(200).json(new ApiResponse(200, playlist, 'Playlist fetched'));
  } catch (error) {
    next(error);
  }
};

export const addSongToPlaylist = async (req, res, next) => {
  try {
    const { songId } = req.body;
    const playlist = await Playlist.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found or unauthorized');
    }

    if (!playlist.songs.includes(songId)) {
      playlist.songs.push(songId);
      await playlist.save();
    }

    const updated = await Playlist.findById(playlist._id).populate({
      path: 'songs',
      populate: ['artist', 'album'],
    });

    res.status(200).json(new ApiResponse(200, updated, 'Song added to playlist'));
  } catch (error) {
    next(error);
  }
};

export const removeSongFromPlaylist = async (req, res, next) => {
  try {
    const { songId } = req.params;
    const playlist = await Playlist.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found');
    }

    playlist.songs = playlist.songs.filter((id) => id.toString() !== songId);
    await playlist.save();

    const updated = await Playlist.findById(playlist._id).populate({
      path: 'songs',
      populate: ['artist', 'album'],
    });

    res.status(200).json(new ApiResponse(200, updated, 'Song removed from playlist'));
  } catch (error) {
    next(error);
  }
};

export const deletePlaylist = async (req, res, next) => {
  try {
    const playlist = await Playlist.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found or unauthorized');
    }

    if (playlist.coverUrl) {
      deleteLocalFile(playlist.coverUrl);
    }

    res.status(200).json(new ApiResponse(200, null, 'Playlist deleted successfully'));
  } catch (error) {
    next(error);
  }
};