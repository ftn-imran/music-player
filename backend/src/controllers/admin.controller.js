import mongoose from 'mongoose';
import Song from '../models/Song.model.js';
import Album from '../models/Album.model.js';
import Artist from '../models/Artist.model.js';
import Genre from '../models/Genre.model.js';
import User from '../models/User.model.js';
import Playlist from '../models/Playlist.model.js';
import PlayHistory from '../models/PlayHistory.model.js';
import {
  getLocalFileUrl,
  normalizeMediaUrl,
  deleteLocalFile,
  deleteLocalFiles,
  deleteUploadedFile,
} from '../config/storage.js';
import { isRedisConnected } from '../config/redis.js';
import { invalidateCache, countRedisKeys } from '../utils/redisCache.js';
import { escapeRegex } from '../utils/validators.js';
import {
  serializeUser,
  serializeSong,
  serializeArtist,
  serializeAlbum,
  SONG_INTERNAL_EXCLUSION,
  USER_SENSITIVE_EXCLUSION,
} from '../utils/serializers.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const parsePositiveDuration = (value, fallback = 180) => {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 86400) {
    throw new ApiError(400, 'Duration must be a positive number of seconds (1–86400).');
  }
  return Math.round(num);
};

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const parseThemeColor = (value, fallback = '#24a67f') => {
  if (value === undefined || value === null || value === '') return fallback;
  const candidate = String(value).trim();
  if (!HEX_COLOR_REGEX.test(candidate)) {
    throw new ApiError(400, 'Theme color must be a valid 6-digit hex color (e.g. #24a67f).');
  }
  return candidate;
};

const parseReleaseYear = (value, fallback = new Date().getFullYear()) => {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  const maxYear = new Date().getFullYear() + 2;
  if (!Number.isInteger(num) || num < 1900 || num > maxYear) {
    throw new ApiError(400, `Release year must be between 1900 and ${maxYear}.`);
  }
  return num;
};

const parseAndValidateSongIds = async (rawSongIds) => {
  let parsed = [];
  if (rawSongIds === undefined || rawSongIds === null || rawSongIds === '') {
    return parsed;
  }

  if (Array.isArray(rawSongIds)) {
    parsed = rawSongIds;
  } else {
    try {
      const json = JSON.parse(rawSongIds);
      if (!Array.isArray(json)) {
        throw new Error('songIds must be an array');
      }
      parsed = json;
    } catch {
      throw new ApiError(400, 'songIds must be a valid JSON array of track IDs.');
    }
  }

  const uniqueIds = [...new Set(parsed.map((id) => String(id).trim()).filter(Boolean))];
  if (uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    throw new ApiError(400, 'One or more track IDs in songIds are invalid.');
  }

  if (uniqueIds.length > 0) {
    const existingCount = await Song.countDocuments({ _id: { $in: uniqueIds } });
    if (existingCount !== uniqueIds.length) {
      throw new ApiError(400, 'One or more selected tracks do not exist.');
    }
  }

  return uniqueIds;
};

// Validate IANA timezone so MongoDB $dateToString and JS date keys never drift
const resolveValidTimezone = (requestedTz) => {
  const candidate =
    String(requestedTz || process.env.APP_TIMEZONE || 'Asia/Kolkata').trim();
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
};

// Build exact 7-day calendar buckets matching YYYY-MM-DD in the resolved timezone
const getLast7DaysBuckets = (timeZone) => {
  const keyFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const labelFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
  });

  const buckets = [];
  const nowMs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  for (let i = 6; i >= 0; i--) {
    const d = new Date(nowMs - i * oneDayMs);
    buckets.push({
      date: keyFormatter.format(d),
      label: labelFormatter.format(d),
      streams: 0,
      registeredUsers: 0,
      unknownUsers: 0,
    });
  }
  return buckets;
};

// Resolve Artist by ObjectId OR find/auto-create by name
const resolveOrCreateArtist = async (artistInput) => {
  const value = String(artistInput || '').trim();
  if (!value) throw new ApiError(400, 'Artist is required');

  if (mongoose.Types.ObjectId.isValid(value)) {
    const existingById = await Artist.findById(value);
    if (existingById) return existingById;
  }

  const escaped = escapeRegex(value);
  let artist = await Artist.findOne({
    name: { $regex: `^${escaped}$`, $options: 'i' },
  });
  if (!artist) {
    artist = await Artist.create({ name: value, verified: true });
  }
  return artist;
};

// Resolve Album by ObjectId OR find/auto-create by title
const resolveOrCreateAlbum = async (
  albumInput,
  artistId,
  genre,
  releaseYear,
  fallbackCoverUrl
) => {
  const value = String(albumInput || '').trim();
  if (!value) return null;

  if (mongoose.Types.ObjectId.isValid(value)) {
    const existingById = await Album.findById(value);
    if (existingById) return existingById;
  }

  const escaped = escapeRegex(value);
  let album = await Album.findOne({
    title: { $regex: `^${escaped}$`, $options: 'i' },
  });
  if (!album) {
    album = await Album.create({
      title: value,
      artist: artistId,
      genre: genre || 'Bollywood',
      releaseYear: Number(releaseYear) || new Date().getFullYear(),
      coverUrl: fallbackCoverUrl || '',
      themeColor: '#24a67f',
      songs: [],
    });
  }
  return album;
};

// Find or auto-create a Genre document
const resolveOrCreateGenre = async (genreInput) => {
  const value = String(genreInput || 'Bollywood').trim() || 'Bollywood';
  const rawSlug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const slug = rawSlug || encodeURIComponent(value.toLowerCase()).slice(0, 60);

  let genreDoc = await Genre.findOne({ slug });
  if (!genreDoc) {
    genreDoc = await Genre.create({ name: value, slug });
  }
  return genreDoc.name;
};

// 1. Dashboard Analytics API (Fixed 7-Day Activity Aggregation + Top 10 Active Users)
export const getDashboardStats = async (req, res, next) => {
  try {
    const timeZone = resolveValidTimezone(req.query.tz);
    // 8-day buffer in $match guarantees no timezone offset clips the oldest bucket
    const matchWindowStart = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);

    const [
      totalSongs,
      totalAlbums,
      totalArtists,
      totalUsers,
      topSongs,
      topNewUsers,
      dailyPlayAgg,
      topActiveUsersAgg,
      playsAgg,
    ] = await Promise.all([
      Song.countDocuments(),
      Album.countDocuments(),
      Artist.countDocuments(),
      User.countDocuments(),
      Song.find()
        .select(SONG_INTERNAL_EXCLUSION)
        .populate('artist', 'name avatarUrl')
        .populate('album', 'title coverUrl')
        .sort({ playsCount: -1 })
        .limit(5)
        .lean(),
      User.find()
        .select('name email avatarUrl role isActive isEmailVerified createdAt')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      PlayHistory.aggregate([
        {
          $match: {
            playedAt: { $gte: matchWindowStart },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$playedAt',
                timezone: timeZone,
              },
            },
            streams: { $sum: 1 },
            registeredUserSet: { $addToSet: '$user' },
            unknownGuestSet: { $addToSet: '$guestId' },
          },
        },
        {
          $project: {
            _id: 0,
            date: '$_id',
            streams: 1,
            registeredUsers: {
              $size: {
                $filter: {
                  input: '$registeredUserSet',
                  as: 'u',
                  cond: { $ne: ['$$u', null] },
                },
              },
            },
            unknownUsers: {
              $size: {
                $filter: {
                  input: '$unknownGuestSet',
                  as: 'g',
                  cond: { $ne: ['$$g', null] },
                },
              },
            },
          },
        },
      ]),
      PlayHistory.aggregate([
        { $match: { user: { $ne: null } } },
        {
          $group: {
            _id: '$user',
            streamCount: { $sum: 1 },
            lastActive: { $max: '$playedAt' },
          },
        },
        { $sort: { streamCount: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'userInfo',
          },
        },
        { $unwind: '$userInfo' },
        {
          $project: {
            _id: '$userInfo._id',
            name: '$userInfo.name',
            email: '$userInfo.email',
            avatarUrl: '$userInfo.avatarUrl',
            role: '$userInfo.role',
            streamCount: 1,
            lastActive: 1,
          },
        },
      ]),
      Song.aggregate([
        { $group: { _id: null, totalPlays: { $sum: '$playsCount' } } },
      ]),
    ]);

    const totalPlays = playsAgg[0]?.totalPlays || 0;

    // Merge timezone-aligned daily aggregation into exact 7-day continuous buckets
    const buckets = getLast7DaysBuckets(timeZone);
    const dailyMap = new Map(dailyPlayAgg.map((row) => [row.date, row]));
    const dailyActivity = buckets.map((bucket) => {
      const match = dailyMap.get(bucket.date);
      return match
        ? {
            ...bucket,
            streams: Number(match.streams) || 0,
            registeredUsers: Number(match.registeredUsers) || 0,
            unknownUsers: Number(match.unknownUsers) || 0,
          }
        : bucket;
    });

    const redisKeysCount = await countRedisKeys('*');

    res.status(200).json(
      new ApiResponse(200, {
        timeZone,
        totalSongs,
        totalAlbums,
        totalArtists,
        totalUsers,
        totalPlays,
        topSongs: topSongs.map(serializeSong),
        dailyActivity,
        topActiveUsers: topActiveUsersAgg.map((u) => ({
          _id: u._id,
          name: u.name,
          email: u.email,
          avatarUrl: normalizeMediaUrl(u.avatarUrl),
          role: u.role,
          streamCount: u.streamCount,
          lastActive: u.lastActive,
        })),
        topNewUsers: topNewUsers.map((u) =>
          serializeUser(u, { includeLikedSongs: false })
        ),
        redisStatus: {
          connected: isRedisConnected,
          cachedKeys: redisKeysCount,
        },
      })
    );
  } catch (error) {
    next(error);
  }
};

// 2. Live Unique Track Title Check
export const checkTrackTitle = async (req, res, next) => {
  try {
    if (req.query.title !== undefined && typeof req.query.title !== 'string') {
      throw new ApiError(400, 'Invalid title query parameter');
    }
    const title = String(req.query.title || '').trim();
    const excludeId = req.query.excludeId;

    if (!title) {
      return res.status(200).json(new ApiResponse(200, { exists: false }));
    }

    const query = { titleLower: title.toLowerCase() };
    if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
      query._id = { $ne: excludeId };
    }

    const existing = await Song.findOne(query).select('_id title');
    res.status(200).json(new ApiResponse(200, { exists: Boolean(existing) }));
  } catch (error) {
    next(error);
  }
};

// 3. Upload New Track
export const uploadSong = async (req, res, next) => {
  const audioFile = req.files?.audio?.[0];
  const coverFile = req.files?.cover?.[0];

  try {
    const {
      title,
      artistId,
      artistName,
      albumId,
      albumName,
      genre,
      releaseYear,
      duration,
      lyrics,
    } = req.body;

    if (!title || !String(title).trim() || !audioFile) {
      throw new ApiError(400, 'Track title and audio file are required');
    }

    if (coverFile && coverFile.size > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Cover artwork must be less than 2MB');
    }

    const cleanTitle = String(title).trim();
    const duplicate = await Song.findOne({ titleLower: cleanTitle.toLowerCase() });
    if (duplicate) {
      throw new ApiError(409, `A track titled "${cleanTitle}" already exists`);
    }

    const audioUrl = getLocalFileUrl(req, 'audio', audioFile.filename);
    const coverUrl = coverFile
      ? getLocalFileUrl(req, 'covers', coverFile.filename)
      : '';

    const resolvedGenre = await resolveOrCreateGenre(genre);
    const resolvedArtist = await resolveOrCreateArtist(artistId || artistName);
    const resolvedAlbum = await resolveOrCreateAlbum(
      albumId || albumName,
      resolvedArtist._id,
      resolvedGenre,
      releaseYear,
      coverUrl
    );

    const validReleaseYear = parseReleaseYear(releaseYear);
    const validDuration = parsePositiveDuration(duration, 180);

    const song = await Song.create({
      title: cleanTitle,
      titleLower: cleanTitle.toLowerCase(),
      artist: resolvedArtist._id,
      album: resolvedAlbum ? resolvedAlbum._id : null,
      genre: resolvedGenre,
      releaseYear: validReleaseYear,
      duration: validDuration,
      audioUrl,
      audioFileName: audioFile.filename,
      coverUrl,
      lyrics: lyrics || undefined,
    });

    if (resolvedAlbum) {
      await Album.findByIdAndUpdate(resolvedAlbum._id, {
        $addToSet: { songs: song._id },
      });
    }

    await invalidateCache('*');

    const populated = await Song.findById(song._id)
      .select(SONG_INTERNAL_EXCLUSION)
      .populate('artist', 'name avatarUrl')
      .populate('album', 'title coverUrl');

    res
      .status(201)
      .json(new ApiResponse(201, serializeSong(populated), 'Track uploaded successfully'));
  } catch (error) {
    if (audioFile) deleteUploadedFile(audioFile);
    if (coverFile) deleteUploadedFile(coverFile);
    next(error);
  }
};

// 4. Update Track Metadata & Cover
export const updateSong = async (req, res, next) => {
  const newCoverFile = req.files?.cover?.[0];
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid track ID');
    }

    const {
      title,
      artistId,
      artistName,
      albumId,
      albumName,
      genre,
      releaseYear,
      duration,
      lyrics,
    } = req.body;

    const song = await Song.findById(req.params.id);
    if (!song) throw new ApiError(404, 'Track not found');

    if (newCoverFile && newCoverFile.size > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Cover artwork must be less than 2MB');
    }

    if (title && String(title).trim()) {
      const cleanTitle = String(title).trim();
      const duplicate = await Song.findOne({
        titleLower: cleanTitle.toLowerCase(),
        _id: { $ne: song._id },
      });
      if (duplicate) {
        throw new ApiError(409, `A track titled "${cleanTitle}" already exists`);
      }
      song.title = cleanTitle;
      song.titleLower = cleanTitle.toLowerCase();
    }

    if (newCoverFile) {
      if (song.coverUrl) deleteLocalFile(song.coverUrl);
      song.coverUrl = getLocalFileUrl(req, 'covers', newCoverFile.filename);
    }

    if (genre) {
      song.genre = await resolveOrCreateGenre(genre);
    }

    if (artistId || artistName) {
      const resolvedArtist = await resolveOrCreateArtist(artistId || artistName);
      song.artist = resolvedArtist._id;
    }

    const oldAlbumId = song.album ? song.album.toString() : null;
    if (albumId !== undefined || albumName !== undefined) {
      const resolvedAlbum = await resolveOrCreateAlbum(
        albumId || albumName,
        song.artist,
        song.genre,
        releaseYear || song.releaseYear,
        song.coverUrl
      );
      const newAlbumId = resolvedAlbum ? resolvedAlbum._id.toString() : null;
      song.album = resolvedAlbum ? resolvedAlbum._id : null;

      if (oldAlbumId && oldAlbumId !== newAlbumId) {
        await Album.findByIdAndUpdate(oldAlbumId, { $pull: { songs: song._id } });
      }
      if (newAlbumId && oldAlbumId !== newAlbumId) {
        await Album.findByIdAndUpdate(newAlbumId, {
          $addToSet: { songs: song._id },
        });
      }
    }

    if (releaseYear !== undefined && releaseYear !== '') {
      song.releaseYear = parseReleaseYear(releaseYear, song.releaseYear);
    }
    if (duration !== undefined && duration !== '') {
      song.duration = parsePositiveDuration(duration, song.duration);
    }
    if (lyrics !== undefined) song.lyrics = String(lyrics);

    await song.save();
    await invalidateCache('*');

    const populated = await Song.findById(song._id)
      .select(SONG_INTERNAL_EXCLUSION)
      .populate('artist', 'name avatarUrl')
      .populate('album', 'title coverUrl');

    res
      .status(200)
      .json(new ApiResponse(200, serializeSong(populated), 'Track updated successfully'));
  } catch (error) {
    if (newCoverFile) {
      deleteUploadedFile(newCoverFile);
    }
    next(error);
  }
};

// 5. Delete Track (Super Admin Only - Full Cascading File & DB Cleanup)
export const deleteSong = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid track ID');
    }

    const song = await Song.findById(req.params.id);
    if (!song) throw new ApiError(404, 'Track not found');

    // Preserve cover file if an auto-created album or another song still shares its URL
    const filesToDelete = [song.audioUrl];
    if (song.coverUrl) {
      const [albumUsesCover, otherSongUsesCover] = await Promise.all([
        Album.exists({ coverUrl: song.coverUrl }),
        Song.exists({ _id: { $ne: song._id }, coverUrl: song.coverUrl }),
      ]);
      if (!albumUsesCover && !otherSongUsesCover) {
        filesToDelete.push(song.coverUrl);
      }
    }
    deleteLocalFiles(filesToDelete);

    await Promise.all([
      song.album
        ? Album.findByIdAndUpdate(song.album, { $pull: { songs: song._id } })
        : Promise.resolve(),
      Playlist.updateMany({ songs: song._id }, { $pull: { songs: song._id } }),
      User.updateMany(
        {},
        {
          $pull: {
            likedSongs: song._id,
            recentlyPlayed: { song: song._id },
          },
        }
      ),
      PlayHistory.deleteMany({ song: song._id }),
      song.deleteOne(),
    ]);

    await invalidateCache('*');
    res
      .status(200)
      .json(new ApiResponse(200, null, 'Track and associated local files deleted'));
  } catch (error) {
    next(error);
  }
};

// 6. Artist CRUD
export const createArtist = async (req, res, next) => {
  try {
    const { name, bio, verified } = req.body;
    if (!name || !String(name).trim()) {
      throw new ApiError(400, 'Artist name is required');
    }

    if (req.file && req.file.size > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Artist photo must be less than 2MB');
    }

    const avatarUrl = req.file
      ? getLocalFileUrl(req, 'avatars', req.file.filename)
      : '';

    const artist = await Artist.create({
      name: String(name).trim(),
      bio: bio ? String(bio).trim() : '',
      avatarUrl,
      verified: verified !== undefined ? verified === 'true' || verified === true : true,
    });

    await invalidateCache('*');
    res
      .status(201)
      .json(new ApiResponse(201, serializeArtist(artist), 'Artist created successfully'));
  } catch (error) {
    if (req.file) deleteUploadedFile(req.file);
    next(error);
  }
};

export const updateArtist = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid artist ID');
    }

    const { name, bio, verified } = req.body;
    const artist = await Artist.findById(req.params.id);
    if (!artist) throw new ApiError(404, 'Artist not found');

    if (req.file && req.file.size > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Artist photo must be less than 2MB');
    }

    if (req.file) {
      if (artist.avatarUrl) deleteLocalFile(artist.avatarUrl);
      artist.avatarUrl = getLocalFileUrl(req, 'avatars', req.file.filename);
    }

    if (name && String(name).trim()) artist.name = String(name).trim();
    if (bio !== undefined) artist.bio = String(bio).trim();
    if (verified !== undefined) {
      artist.verified = verified === 'true' || verified === true;
    }

    await artist.save();
    await invalidateCache('*');

    res
      .status(200)
      .json(new ApiResponse(200, serializeArtist(artist), 'Artist updated successfully'));
  } catch (error) {
    if (req.file) deleteUploadedFile(req.file);
    next(error);
  }
};

export const deleteArtist = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid artist ID');
    }

    const artist = await Artist.findById(req.params.id);
    if (!artist) throw new ApiError(404, 'Artist not found');

    const [songCount, albumCount] = await Promise.all([
      Song.countDocuments({ artist: artist._id }),
      Album.countDocuments({ artist: artist._id }),
    ]);

    if (songCount > 0 || albumCount > 0) {
      const refs = [];
      if (songCount > 0) refs.push(`${songCount} ${songCount === 1 ? 'track' : 'tracks'}`);
      if (albumCount > 0) refs.push(`${albumCount} ${albumCount === 1 ? 'album' : 'albums'}`);
      throw new ApiError(
        409,
        `Cannot delete "${artist.name}" because they are still linked to ${refs.join(
          ' and '
        )}. Reassign or delete those items first.`
      );
    }

    deleteLocalFile(artist.avatarUrl);
    await artist.deleteOne();
    await invalidateCache('*');

    res.status(200).json(new ApiResponse(200, null, 'Artist deleted successfully'));
  } catch (error) {
    next(error);
  }
};

// 7. Album CRUD
export const createAlbum = async (req, res, next) => {
  try {
    const { title, artistId, releaseYear, genre, themeColor, songIds } = req.body;
    if (!title || !String(title).trim() || !artistId) {
      throw new ApiError(400, 'Album title and artist are required');
    }

    if (!mongoose.Types.ObjectId.isValid(artistId)) {
      throw new ApiError(400, 'Invalid artist ID');
    }

    const artistExists = await Artist.exists({ _id: artistId });
    if (!artistExists) {
      throw new ApiError(404, 'Selected artist not found');
    }

    if (req.file && req.file.size > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Album cover must be less than 2MB');
    }

    const parsedSongs = await parseAndValidateSongIds(songIds);
    const validReleaseYear = parseReleaseYear(releaseYear);
    const resolvedGenre = await resolveOrCreateGenre(genre);

    const coverUrl = req.file
      ? getLocalFileUrl(req, 'covers', req.file.filename)
      : '';

    const album = await Album.create({
      title: String(title).trim(),
      artist: artistId,
      coverUrl,
      releaseYear: validReleaseYear,
      genre: resolvedGenre,
      themeColor: parseThemeColor(themeColor),
      songs: parsedSongs,
    });

    if (parsedSongs.length > 0) {
      await Promise.all([
        Album.updateMany(
          { _id: { $ne: album._id }, songs: { $in: parsedSongs } },
          { $pull: { songs: { $in: parsedSongs } } }
        ),
        Song.updateMany(
          { _id: { $in: parsedSongs } },
          { $set: { album: album._id } }
        ),
      ]);
    }

    await invalidateCache('*');
    const populated = await Album.findById(album._id)
      .populate('artist', 'name avatarUrl')
      .populate('songs', 'title');
    res
      .status(201)
      .json(new ApiResponse(201, serializeAlbum(populated), 'Album created successfully'));
  } catch (error) {
    if (req.file) deleteUploadedFile(req.file);
    next(error);
  }
};

export const updateAlbum = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid album ID');
    }

    const { title, artistId, releaseYear, genre, themeColor, songIds } = req.body;
    const album = await Album.findById(req.params.id);
    if (!album) throw new ApiError(404, 'Album not found');

    if (req.file && req.file.size > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Album cover must be less than 2MB');
    }

    if (artistId !== undefined && artistId !== '') {
      if (!mongoose.Types.ObjectId.isValid(artistId)) {
        throw new ApiError(400, 'Invalid artist ID');
      }
      const artistExists = await Artist.exists({ _id: artistId });
      if (!artistExists) {
        throw new ApiError(404, 'Selected artist not found');
      }
      album.artist = artistId;
    }

    if (title && String(title).trim()) album.title = String(title).trim();
    if (releaseYear !== undefined && releaseYear !== '') {
      album.releaseYear = parseReleaseYear(releaseYear, album.releaseYear);
    }
    if (genre) album.genre = await resolveOrCreateGenre(genre);
    if (themeColor !== undefined && themeColor !== '') {
      album.themeColor = parseThemeColor(themeColor, album.themeColor);
    }

    if (songIds !== undefined) {
      const parsedSongs = await parseAndValidateSongIds(songIds);
      await Song.updateMany({ album: album._id }, { $set: { album: null } });
      if (parsedSongs.length > 0) {
        await Promise.all([
          Album.updateMany(
            { _id: { $ne: album._id }, songs: { $in: parsedSongs } },
            { $pull: { songs: { $in: parsedSongs } } }
          ),
          Song.updateMany(
            { _id: { $in: parsedSongs } },
            { $set: { album: album._id } }
          ),
        ]);
      }
      album.songs = parsedSongs;
    }

    if (req.file) {
      if (album.coverUrl) deleteLocalFile(album.coverUrl);
      album.coverUrl = getLocalFileUrl(req, 'covers', req.file.filename);
    }

    await album.save();
    await invalidateCache('*');

    const populated = await Album.findById(album._id)
      .populate('artist', 'name avatarUrl')
      .populate('songs', 'title');

    res
      .status(200)
      .json(new ApiResponse(200, serializeAlbum(populated), 'Album updated successfully'));
  } catch (error) {
    if (req.file) deleteUploadedFile(req.file);
    next(error);
  }
};

export const deleteAlbum = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid album ID');
    }

    const album = await Album.findById(req.params.id);
    if (!album) throw new ApiError(404, 'Album not found');

    deleteLocalFile(album.coverUrl);
    await Song.updateMany({ album: album._id }, { $set: { album: null } });
    await album.deleteOne();
    await invalidateCache('*');

    res.status(200).json(new ApiResponse(200, null, 'Album deleted successfully'));
  } catch (error) {
    next(error);
  }
};

// 8. Registered Users & Role Management
export const getAllUsers = async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search !== undefined && search !== '') {
      if (typeof search !== 'string') {
        throw new ApiError(400, 'Invalid search query parameter');
      }
      const trimmedSearch = search.trim();
      if (trimmedSearch) {
        const q = escapeRegex(trimmedSearch);
        filter.$or = [
          { name: { $regex: q, $options: 'i' } },
          { email: { $regex: q, $options: 'i' } },
        ];
      }
    }

    const [users, topNewUsers] = await Promise.all([
      User.find(filter)
        .select('name email avatarUrl role isActive isEmailVerified createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      User.find()
        .select('name email avatarUrl role isActive isEmailVerified createdAt')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          {
            users: users.map((u) => serializeUser(u, { includeLikedSongs: false })),
            topNewUsers: topNewUsers.map((u) =>
              serializeUser(u, { includeLikedSongs: false })
            ),
          },
          'Users list fetched'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const updateUserRoleOrStatus = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid user ID');
    }

    const { role, isActive } = req.body;
    const user = await User.findById(req.params.id).select(USER_SENSITIVE_EXCLUSION);
    if (!user) throw new ApiError(404, 'User not found');

    if (user.role === 'superadmin') {
      throw new ApiError(403, 'The default Super Admin cannot be modified');
    }

    if (role) {
      if (!['user', 'admin'].includes(role)) {
        throw new ApiError(400, 'Role can only be toggled between user and admin');
      }
      user.role = role;
    }

    if (isActive !== undefined) {
      if (typeof isActive === 'boolean') {
        user.isActive = isActive;
      } else if (String(isActive).toLowerCase() === 'true') {
        user.isActive = true;
      } else if (String(isActive).toLowerCase() === 'false') {
        user.isActive = false;
      } else {
        throw new ApiError(400, 'isActive must be a boolean value.');
      }

      if (!user.isActive) {
        user.refreshTokenHashes = [];
        user.adminRefreshTokenHashes = [];
      }
    }

    await user.save({ validateBeforeSave: false });

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          serializeUser(user, { includeLikedSongs: false }),
          'User updated successfully'
        )
      );
  } catch (error) {
    next(error);
  }
};

export const deleteUserBySuperAdmin = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid user ID');
    }

    const user = await User.findById(req.params.id);
    if (!user) throw new ApiError(404, 'User not found');

    if (user.role === 'superadmin') {
      throw new ApiError(403, 'The default Super Admin account cannot be deleted');
    }

    const userPlaylists = await Playlist.find({ owner: user._id });
    deleteLocalFiles(userPlaylists.map((p) => p.coverUrl));
    await Playlist.deleteMany({ owner: user._id });
    await PlayHistory.deleteMany({ user: user._id });
    if (user.avatarUrl) deleteLocalFile(user.avatarUrl);

    await user.deleteOne();
    await invalidateCache('*');

    res
      .status(200)
      .json(new ApiResponse(200, null, 'User and all associated data deleted'));
  } catch (error) {
    next(error);
  }
};

export const flushRedisCache = async (req, res, next) => {
  try {
    await invalidateCache('*');
    res
      .status(200)
      .json(new ApiResponse(200, null, 'Redis cache cleared successfully'));
  } catch (error) {
    next(error);
  }
};