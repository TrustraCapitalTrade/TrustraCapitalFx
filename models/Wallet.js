// backend/models/Wallet.js
import mongoose, { Schema } from 'mongoose';

/**
 * Company/Official Deposit Wallet Addresses
 * Stores publicly displayed wallet addresses for user deposits
 */
const walletSchema = new Schema(
  {
    coinName: {
      type: String,
      required: [true, 'Coin name is required (e.g., Bitcoin, Tether)'],
      trim: true,
      minlength: [3, 'Coin name too short'],
      maxlength: [50, 'Coin name too long']
    },

    symbol: {
      type: String,
      required: [true, 'Coin symbol is required (e.g., BTC, USDT)'],
      uppercase: true,
      trim: true,
      minlength: [2, 'Symbol too short'],
      maxlength: [8, 'Symbol too long'],
      index: true,
      unique: true
    },

    address: {
      type: String,
      required: [true, 'Wallet address is required'],
      trim: true,
      unique: true,
      validate: {
        validator: (v) => v.length >= 25 && v.length <= 120,
        message: 'Invalid wallet address length'
      }
    },

    network: {
      type: String,
      required: [true, 'Network is required (e.g., ERC20, TRC20, BTC)'],
      uppercase: true,
      trim: true,
      enum: ['ERC20', 'TRC20', 'BEP20', 'BTC', 'SOL', 'LTC', 'OTHER'],
      index: true
    },

    qrCodeUrl: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (v) => !v || v.startsWith('http'),
        message: 'QR code must be a valid URL'
      }
    },

    memoTagRequired: {
      type: Boolean,
      default: false
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true
    },

    minDeposit: {
      type: mongoose.Schema.Types.Decimal128,
      default: () => mongoose.Types.Decimal128.fromString('0'),
      get: (v) => (v ? parseFloat(v.toString()) : 0)
    },

    addedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    lastCheckedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: { getters: true },
    toObject: { getters: true }
  }
);

// Force uppercase symbol
walletSchema.pre('save', function (next) {
  if (this.isModified('symbol')) {
    this.symbol = this.symbol.toUpperCase();
  }
  if (this.isNew) {
    this.lastCheckedAt = new Date();
  }
  next();
});

const Wallet = mongoose.model('Wallet', walletSchema);
export default Wallet;
