import mongoose from 'mongoose';
import Playlist from '../models/Playlist.model.js';
import Song from '../models/Song.model.js';
import {
  getLocalFileUrl,
  deleteLocalFile,
  deleteUploadedFile,
} from '../config/storage.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import {
  serializePlaylist,
  SONG_INTERNAL_EXCLUSION,
  ARTIST_REF_FIELDS,
  ALBUM_REF_FIELDS,
} from '../utils/serializers.js';

const PLAYLIST_SONGS_POPULATE = {
  path: 'songs',
  select: SONG_INTERNAL_EXCLUSION,
  populate: [
    { path: 'artist', select: ARTIST_REF_FIELDS },
    { path: 'album', select: ALBUM_REF_FIELDS },
  ],
};

export const createPlaylist = async (req, res, next) => {
  try {
    const { name, description, isPublic = true } = req.body;
    if (!name || !String(name).trim()) {
      throw new ApiError(400, 'Playlist name is required');
    }

    if (req.file && req.file.size > 2 * 1024 * 1024) {
      throw new ApiError(400, 'Playlist cover image must be less than 2MB');
    }

    const coverUrl = req.file
      ? getLocalFileUrl(req, 'covers', req.file.filename)
      : '';

    const normalizedPublic =
      isPublic === true || String(isPublic).toLowerCase() === 'true';

    const playlist = await Playlist.create({
      name: String(name).trim(),
      description: description ? String(description).trim() : '',
      coverUrl,
      isPublic: normalizedPublic,
      owner: req.user._id,
      songs: [],
    });

    res
      .status(201)
      .json(
        new ApiResponse(201, serializePlaylist(playlist), 'Playlist created successfully')
      );
  } catch (error) {
    if (req.file) {
      deleteUploadedFile(req.file);
    }
    next(error);
  }
};

export const updatePlaylist = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid playlist ID');
    }

    const { name, description, isPublic } = req.body;
    const playlist = await Playlist.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found or you do not have permission to edit it');
    }

    if (req.file && req.file.size > 2 * 1024 * 1024) {
      throw new ApiError(400, 'Playlist cover image must be less than 2MB');
    }

    if (req.file) {
      if (playlist.coverUrl) {
        deleteLocalFile(playlist.coverUrl);
      }
      playlist.coverUrl = getLocalFileUrl(req, 'covers', req.file.filename);
    }

    if (name && String(name).trim()) {
      playlist.name = String(name).trim();
    }
    if (description !== undefined) {
      playlist.description = String(description).trim();
    }
    if (isPublic !== undefined) {
      playlist.isPublic =
        isPublic === true || String(isPublic).toLowerCase() === 'true';
    }

    await playlist.save();

    const updated = await Playlist.findById(playlist._id)
      .populate('owner', 'name avatarUrl')
      .populate(PLAYLIST_SONGS_POPULATE);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          serializePlaylist(updated),
          'Playlist updated successfully'
        )
      );
  } catch (error) {
    if (req.file) {
      deleteUploadedFile(req.file);
    }
    next(error);
  }
};

export const getUserPlaylists = async (req, res, next) => {
  try {
    const playlists = await Playlist.find({ owner: req.user._id })
      .populate(PLAYLIST_SONGS_POPULATE)
      .sort({ createdAt: -1 });

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          playlists.map(serializePlaylist),
          'User playlists fetched'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const getPlaylistById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid playlist ID');
    }

    const playlist = await Playlist.findById(req.params.id)
      .populate('owner', 'name avatarUrl')
      .populate(PLAYLIST_SONGS_POPULATE);

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found');
    }

    const ownerId = playlist.owner?._id || playlist.owner;
    const isOwner = ownerId && ownerId.toString() === req.user._id.toString();
    if (!playlist.isPublic && !isOwner) {
      throw new ApiError(403, 'Forbidden: This playlist is private');
    }

    res
      .status(200)
      .json(new ApiResponse(200, serializePlaylist(playlist), 'Playlist fetched'));
  } catch (error) {
    next(error);
  }
};

export const addSongToPlaylist = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid playlist ID');
    }

    const { songId } = req.body;
    if (!songId || !mongoose.Types.ObjectId.isValid(songId)) {
      throw new ApiError(400, 'A valid songId is required');
    }

    const [playlist, songExists] = await Promise.all([
      Playlist.findOne({ _id: req.params.id, owner: req.user._id }),
      Song.exists({ _id: songId }),
    ]);

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found or unauthorized');
    }

    if (!songExists) {
      throw new ApiError(404, 'Track not found');
    }

    if (!playlist.songs.some((id) => id.toString() === String(songId))) {
      playlist.songs.push(songId);
      await playlist.save();
    }

    const updated = await Playlist.findById(playlist._id)
      .populate('owner', 'name avatarUrl')
      .populate(PLAYLIST_SONGS_POPULATE);

    res
      .status(200)
      .json(new ApiResponse(200, serializePlaylist(updated), 'Song added to playlist'));
  } catch (error) {
    next(error);
  }
};

export const removeSongFromPlaylist = async (req, res, next) => {
  try {
    const { id, songId } = req.params;
    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(songId)
    ) {
      throw new ApiError(400, 'Invalid playlist or track ID');
    }

    const playlist = await Playlist.findOne({
      _id: id,
      owner: req.user._id,
    });

    if (!playlist) {
      throw new ApiError(404, 'Playlist not found');
    }

    playlist.songs = playlist.songs.filter((entryId) => entryId.toString() !== songId);
    await playlist.save();

    const updated = await Playlist.findById(playlist._id)
      .populate('owner', 'name avatarUrl')
      .populate(PLAYLIST_SONGS_POPULATE);

    res
      .status(200)
      .json(
        new ApiResponse(200, serializePlaylist(updated), 'Song removed from playlist')
      );
  } catch (error) {
    next(error);
  }
};

export const deletePlaylist = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid playlist ID');
    }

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