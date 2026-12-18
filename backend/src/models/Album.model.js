import mongoose from 'mongoose';

const albumSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Album title is required'],
      trim: true,
    },
    artist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Artist',
      required: true,
    },
    coverUrl: {
      type: String,
      default: '',
    },
    releaseYear: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    genre: {
      type: String,
      default: 'Bollywood',
    },
    themeColor: {
      type: String,
      default: '#24a67f',
    },
    songs: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Song',
      },
    ],
  },
  { timestamps: true }
);

const Album = mongoose.model('Album', albumSchema);
export default Album;