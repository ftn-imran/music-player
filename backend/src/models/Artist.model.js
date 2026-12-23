import mongoose from 'mongoose';

const artistSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Artist name is required'],
      trim: true,
    },
    bio: {
      type: String,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    verified: {
      type: Boolean,
      default: true,
    },
    monthlyListeners: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const Artist = mongoose.model('Artist', artistSchema);
export default Artist;