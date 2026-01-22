import mongoose, { Schema } from 'mongoose';

const decimalGetter = (v) => (v ? parseFloat(v.toString()) : 0);

const decimalSetter = (v) => {
  if (v == null) return null;
  const str = v.toString().trim();
  if (isNaN(parseFloat(str)) || str === '') {
    throw new Error('Invalid deposit amount');
  }
  return mongoose.Types.Decimal128.fromString(str);
};

const depositSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
      set: decimalSetter,
    },

    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 8, // e.g. USDT, BTC, ETH, NGN, USD...
      index: true,  // useful for reports per currency
    },

    // Crypto-specific
    txHash: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      // Optional: could add custom validator for format later
    },

    // For manual / fiat deposits
    paymentMethod: {
      type: String,
      enum: ['crypto', 'bank_transfer', 'card', 'manual', 'other'],
      default: 'crypto',
    },

    // Very important fields in real systems
    status: {
      type: String,
      enum: ['pending', 'processing', 'approved', 'rejected', 'failed'],
      default: 'pending',
      index: true,
    },

    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User', // admin who approved/rejected
      default: null,
    },

    adminNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },

    // Security & audit
    ipAddress: {
      type: String,
      trim: true,
    },

    proofImage: {
      type: String, // URL to screenshot/receipt (stored in S3/Cloudinary)
      trim: true,
    },

    // For crypto: which network was used
    network: {
      type: String,
      enum: ['ERC20', 'TRC20', 'BEP20', 'BTC', 'other'],
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { getters: true, virtuals: true },
    toObject: { getters: true, virtuals: true },
  }
);

// ── Business Validation Hook
depositSchema.pre('save', function (next) {
  // 1. Amount must be positive
  const amountNum = parseFloat(this.amount?.toString() || '0');
  if (amountNum <= 0) {
    return next(new Error('Deposit amount must be greater than zero'));
  }

  // 2. For crypto deposits: require txHash
  if (this.paymentMethod === 'crypto' && !this.txHash) {
    return next(new Error('Transaction hash is required for crypto deposits'));
  }

  // 3. Optional: minimum amount per currency (could be moved to config/service)
  // if (this.currency === 'USDT' && amountNum < 10) {
  //   return next(new Error('Minimum deposit for USDT is 10'));
  // }

  next();
});

// Optional virtual: formatted amount for frontend
depositSchema.virtual('formattedAmount').get(function () {
  return this.amount ? parseFloat(this.amount.toString()).toFixed(8) : '0.00';
});

export default mongoose.model('Deposit', depositSchema);
