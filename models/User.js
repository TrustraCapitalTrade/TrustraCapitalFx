<<<<<<< HEAD
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address'],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // ← important: never return password in queries
    },

    balance: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalInvested: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalEstimatedProfit: {
      type: Number,
      default: 0,
    },

    // Optional / recommended additional fields for a trading platform
    plan: {
      type: String,
      enum: ['Rio', 'Starter', 'Pro', 'Premium', 'Elite'],
      default: 'Rio',
    },

    btcWallet: {
      type: String,
      sparse: true, // allows null/undefined without unique index error
    },

    isAdmin: {
      type: Boolean,
      default: false,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    resetPasswordToken: String,
    resetPasswordExpire: Date,

    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true, // automatically adds updatedAt
  }
);

// Hash password before saving (only if modified)
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Method to compare password
UserSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
=======
// models/User.js
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  balance: { type: Number, default: 0 },
  invested: { type: Number, default: 0 }, // <-- required for admin route
  plan: { type: String, default: 'Rio' },
  isAdmin: { type: Boolean, default: false } // <-- needed for verifyAdmin
}, { timestamps: true });

export default mongoose.model('User', userSchema);
>>>>>>> 5be563b (Initial frontend commit: React/Vite app with auth, dashboard, and Render backend integration)
