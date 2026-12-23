import mongoose from 'mongoose';
import { normalizeMediaUrl } from '../config/storage.js';

export const USER_SENSITIVE_EXCLUSION =
  '-password -refreshToken -refreshTokenHashes -adminRefreshTokenHashes -otpHash -otpExpiry -otpPurpose -otpAttempts -recentlyPlayed -__v';

export const PUBLIC_USER_PROJECTION =
  'name email avatarUrl role isActive isEmailVerified likedSongs createdAt updatedAt';

export const SONG_INTERNAL_EXCLUSION = '-titleLower -audioFileName -__v';

export const ARTIST_REF_FIELDS = 'name avatarUrl verified bio';
export const ALBUM_REF_FIELDS = 'title coverUrl releaseYear genre themeColor';

const isDocumentObject = (value) =>
  Boolean(
    value &&
      typeof value === 'object' &&
      !(value instanceof Date) &&
      !(value instanceof mongoose.Types.ObjectId) &&
      typeof value.toHexString !== 'function' &&
      !Buffer.isBuffer(value)
  );

const toPlain = (doc) =>
  typeof doc?.toObject === 'function' ? doc.toObject() : doc;

const pickAllowed = (source, allowedKeys) => {
  const result = {};
  for (const key of allowedKeys) {
    if (source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
};

const normalizeField = (target, key) => {
  if (target[key] !== undefined) {
    target[key] = normalizeMediaUrl(target[key]);
  }
};

export const serializeArtist = (artist) => {
  if (!isDocumentObject(artist)) return artist;
  const plain = toPlain(artist);
  const dto = pickAllowed(plain, [
    '_id',
    'name',
    'bio',
    'avatarUrl',
    'verified',
    'monthlyListeners',
    'createdAt',
  ]);
  normalizeField(dto, 'avatarUrl');
  return dto;
};

export const serializeAlbumRef = (album) => {
  if (!isDocumentObject(album)) return album;
  const plain = toPlain(album);
  const dto = pickAllowed(plain, [
    '_id',
    'title',
    'coverUrl',
    'releaseYear',
    'genre',
    'themeColor',
    'artist',
    'createdAt',
  ]);
  normalizeField(dto, 'coverUrl');
  if (dto.artist !== undefined && dto.artist !== null) {
    dto.artist = serializeArtist(dto.artist);
  }
  return dto;
};

export const serializeSong = (song) => {
  if (!song) return null;
  if (!isDocumentObject(song) || song.title === undefined) return song;

  const plain = toPlain(song);
  const dto = pickAllowed(plain, [
    '_id',
    'title',
    'artist',
    'album',
    'genre',
    'releaseYear',
    'duration',
    'audioUrl',
    'coverUrl',
    'lyrics',
    'playsCount',
    'createdAt',
  ]);

  normalizeField(dto, 'audioUrl');
  normalizeField(dto, 'coverUrl');

  if (dto.artist !== undefined && dto.artist !== null) {
    dto.artist = serializeArtist(dto.artist);
  }
  if (dto.album !== undefined) {
    dto.album = dto.album === null ? null : serializeAlbumRef(dto.album);
  }
  return dto;
};

export const serializeAlbum = (album) => {
  if (!album) return null;
  if (!isDocumentObject(album)) return album;

  const plain = toPlain(album);
  const dto = pickAllowed(plain, [
    '_id',
    'title',
    'artist',
    'coverUrl',
    'releaseYear',
    'genre',
    'themeColor',
    'songs',
    'createdAt',
  ]);

  normalizeField(dto, 'coverUrl');

  if (dto.artist !== undefined && dto.artist !== null) {
    dto.artist = serializeArtist(dto.artist);
  }
  if (Array.isArray(dto.songs)) {
    dto.songs = dto.songs.filter(Boolean).map(serializeSong);
  }
  return dto;
};

export const serializePlaylistOwner = (owner) => {
  if (!isDocumentObject(owner)) return owner;
  const plain = toPlain(owner);
  const dto = pickAllowed(plain, ['_id', 'name', 'avatarUrl']);
  normalizeField(dto, 'avatarUrl');
  return dto;
};

export const serializePlaylist = (playlist) => {
  if (!playlist) return null;
  if (!isDocumentObject(playlist)) return playlist;

  const plain = toPlain(playlist);
  const dto = pickAllowed(plain, [
    '_id',
    'name',
    'description',
    'coverUrl',
    'owner',
    'isPublic',
    'songs',
    'createdAt',
    'updatedAt',
  ]);

  normalizeField(dto, 'coverUrl');

  if (dto.owner !== undefined && dto.owner !== null) {
    dto.owner = serializePlaylistOwner(dto.owner);
  }
  if (Array.isArray(dto.songs)) {
    dto.songs = dto.songs.filter(Boolean).map(serializeSong);
  }
  return dto;
};

export const serializeHistoryEntry = (entry) => {
  if (!entry) return null;
  if (!isDocumentObject(entry)) return entry;

  const plain = toPlain(entry);
  const dto = pickAllowed(plain, ['_id', 'song', 'playedAt']);
  if (dto.song !== undefined) {
    dto.song = serializeSong(dto.song);
  }
  return dto;
};

export const serializeGenre = (genre) => {
  if (!genre) return null;
  if (!isDocumentObject(genre)) return genre;

  const plain = toPlain(genre);
  return pickAllowed(plain, ['_id', 'name', 'slug', 'createdAt']);
};

// Strict allowlist serializer for User documents: never exposes password, legacy refreshToken,
// hashed refresh token arrays, OTP metadata, recentlyPlayed, or internal Mongoose fields.
export const serializeUser = (user, { includeLikedSongs = true } = {}) => {
  if (!user) return null;
  const plain = toPlain(user);

  const dto = pickAllowed(plain, [
    '_id',
    'name',
    'email',
    'avatarUrl',
    'role',
    'isActive',
    'isEmailVerified',
    'createdAt',
    'updatedAt',
  ]);

  normalizeField(dto, 'avatarUrl');

  if (includeLikedSongs && Array.isArray(plain.likedSongs)) {
    dto.likedSongs = plain.likedSongs
      .filter(Boolean)
      .map((item) =>
        isDocumentObject(item) && item.title !== undefined
          ? serializeSong(item)
          : item
      );
  }

  return dto;
};
