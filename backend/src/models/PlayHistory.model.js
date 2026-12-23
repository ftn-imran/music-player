import mongoose from 'mongoose';

const playHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    guestId: {
      type: String,
      default: null,
      index: true,
    },
    song: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Song',
      required: true,
      index: true,
    },
    playedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    dedupeBucket: {
      type: String,
      default: undefined,
    },
  },
  { timestamps: true }
);

// Guarantees atomic 90-second cooldown dedupe in MongoDB fallback when Redis is unavailable
playHistorySchema.index({ dedupeBucket: 1 }, { unique: true, sparse: true });

const PlayHistory = mongoose.model('PlayHistory', playHistorySchema);
export default PlayHistory;