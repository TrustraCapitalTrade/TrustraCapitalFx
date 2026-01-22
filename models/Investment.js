import mongoose, { Schema } from 'mongoose';

const decimalGetter = (v) => (v ? parseFloat(v.toString()) : 0);
const decimalSetter = (v) => {
  if (v == null) return null;
  const str = v.toString();
  if (isNaN(parseFloat(str))) {
    throw new Error('Invalid monetary value');
  }
  return mongoose.Types.Decimal128.fromString(str);
};

const investmentSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // Better: reference the actual plan document instead of just storing name
    plan: {
      type: Schema.Types.ObjectId,
      ref: 'InvestmentPlan',
      required: true,
      index: true,
    },

    // Optional: snapshot important plan values at investment time (protection against plan changes)
    planSnapshot: {
      name: { type: String },
      roiPercent: { type: Number },
      durationDays: { type: Number },
      minAmount: { type: Schema.Types.Decimal128 },
      maxAmount: { type: Schema.Types.Decimal128 },
    },

    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
      set: decimalSetter,
    },

    dailyROI: {
      type: Number,
      required: true,
      min: 0,
    },

    startDate: {
      type: Date,
      default: Date.now,
      required: true,
    },

    endDate: {
      type: Date,
      required: true, // better to enforce it
    },

    status: {
      type: String,
      enum: ['pending', 'active', 'completed', 'cancelled', 'failed'],
      default: 'pending',
      index: true,
    },

    lastAccrualDate: {
      type: Date,
      default: Date.now,
    },

    totalProfitEarned: {
      type: Schema.Types.Decimal128,
      default: () => mongoose.Types.Decimal128.fromString('0'),
      get: decimalGetter,
      set: decimalSetter,
    },

    // Very useful in real systems:
    transactionRef: {
      type: String,
      unique: true,
      sparse: true, // allows null values
    },

    cancelledBy: {
      type: String,
      enum: ['user', 'admin', 'system'],
      default: null,
    },

    cancelReason: {
      type: String,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    toJSON: { getters: true, virtuals: true },
    toObject: { getters: true, virtuals: true },
  }
);

// ──────────────────────────────────────────────
//              Business Rules & Calculations
// ──────────────────────────────────────────────

investmentSchema.pre('save', function (next) {
  // 1. Amount validation
  const amountNum = parseFloat(this.amount?.toString() || '0');
  if (amountNum <= 0) {
    return next(new Error('Investment amount must be positive'));
  }

  // 2. End date calculation (only on new documents)
  if (this.isNew && this.durationDays && !this.endDate) {
    const end = new Date(this.startDate);
    end.setDate(end.getDate() + this.durationDays);
    this.endDate = end;
  }

  // 3. Status transition guard (optional but recommended)
  if (this.isModified('status') && this.status === 'completed' && !this.totalProfitEarned) {
    this.totalProfitEarned = mongoose.Types.Decimal128.fromString('0');
  }

  next();
});

// Virtual - current expected total return (not stored)
investmentSchema.virtual('expectedTotalReturn').get(function () {
  const amount = parseFloat(this.amount?.toString() || '0');
  const roi = this.dailyROI || 0;
  const days = this.durationDays || 0;

  return (amount * (1 + roi / 100 * days)).toFixed(2);
});

export default mongoose.model('Investment', investmentSchema);
