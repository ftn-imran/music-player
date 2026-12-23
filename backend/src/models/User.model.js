import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 5,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['user', 'admin', 'superadmin'],
      default: 'user',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    otpHash: {
      type: String,
      default: null,
      select: false,
    },
    otpExpiry: {
      type: Date,
      default: null,
      select: false,
    },
    otpPurpose: {
      type: String,
      enum: ['signup', 'reset', null],
      default: null,
      select: false,
    },
    otpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    likedSongs: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Song',
      },
    ],
    recentlyPlayed: [
      {
        song: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Song',
        },
        playedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    refreshTokenHashes: {
      type: [String],
      default: [],
      select: false,
    },
    adminRefreshTokenHashes: {
      type: [String],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

// Guarantee strictly one Super Admin at the database index level as well
userSchema.index(
  { role: 1 },
  { unique: true, partialFilterExpression: { role: 'superadmin' } }
);

// Enforce single Super Admin invariant at the schema layer
userSchema.pre('save', async function (next) {
  if (this.isModified('role') && this.role === 'superadmin') {
    const existingSuper = await mongoose.models.User.findOne({
      role: 'superadmin',
      _id: { $ne: this._id },
    });
    if (existingSuper) {
      return next(new Error('Only one Super Admin account is allowed in the system.'));
    }
  }

  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10);
  }
  next();
});

userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(String(enteredPassword), this.password);
};

userSchema.methods.setHashedOtp = async function (plainOtp, purpose) {
  this.otpHash = await bcrypt.hash(String(plainOtp), 10);
  this.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
  this.otpPurpose = purpose;
  this.otpAttempts = 0;
};

userSchema.methods.verifyHashedOtp = async function (enteredOtp) {
  if (!this.otpHash) return false;
  if (this.otpExpiry && this.otpExpiry < new Date()) return false;
  return await bcrypt.compare(String(enteredOtp), this.otpHash);
};

userSchema.methods.generateAccessToken = function () {
  return jwt.sign(
    { _id: this._id, email: this.email, role: this.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '1d', algorithm: 'HS256' }
  );
};

userSchema.methods.generateRefreshToken = function () {
  return jwt.sign(
    { _id: this._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d', algorithm: 'HS256' }
  );
};

const User = mongoose.model('User', userSchema);
export default User;