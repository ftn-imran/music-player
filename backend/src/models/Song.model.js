import mongoose from 'mongoose';

const songSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Song title is required'],
      trim: true,
      index: true,
    },
    titleLower: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    artist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Artist',
      required: true,
    },
    album: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Album',
      default: null,
    },
    genre: {
      type: String,
      trim: true,
      default: 'Bollywood',
    },
    releaseYear: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    duration: {
      type: Number,
      default: 180,
    },
    audioUrl: {
      type: String,
      required: [true, 'Audio file is required'],
    },
    audioFileName: {
      type: String,
      required: true,
    },
    coverUrl: {
      type: String,
      default: '',
    },
    lyrics: {
      type: String,
      default: 'Lyrics for this track will be added soon.',
    },
    playsCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

songSchema.pre('validate', function (next) {
  if (this.title) {
    this.titleLower = this.title.trim().toLowerCase();
  }
  next();
});

songSchema.index({ title: 'text', genre: 'text' });

const Song = mongoose.model('Song', songSchema);
export default Song;