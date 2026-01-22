const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address']
  },

  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters']
  },

  balance: { type: Number, default: 0, min: 0 },
  totalInvested: { type: Number, default: 0 },
  totalEstimatedProfit: { type: Number, default: 0 },

  investments: [{
    plan: {
      type: String,
      enum: ['Starter', 'Pro', 'Premium', 'Elite', 'VIP', 'Diamond', 'Platinum', 'Legend'],
      required: true
    },
    amount: { type: Number, required: true, min: 0 },
    createdAt: { type: Date, default: Date.now }
  }],

  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
    required: true
  },

  isDeleted: { type: Boolean, default: false },
  deletedAt: Date,
  deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  lastProfitUpdate: { type: Date, default: Date.now },

  createdAt: { type: Date, default: Date.now },
  lastLogin: Date
}, {
  timestamps: true
});

// Password hashing
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Is admin helper
UserSchema.methods.isAdmin = function () {
  return this.role === 'admin';
};

module.exports = mongoose.model('User', UserSchema);
