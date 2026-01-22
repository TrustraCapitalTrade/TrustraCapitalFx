import mongoose from 'mongoose';

const decimalGetter = (v) => (v ? parseFloat(v.toString()) : 0);
const decimalSetter = (v) => {
  if (v == null) return null;
  const str = v.toString();
  // Optional: extra safety against invalid inputs
  if (isNaN(parseFloat(str))) {
    throw new Error('Invalid decimal value');
  }
  return mongoose.Types.Decimal128.fromString(str);
};

const investmentPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Investment plan name is required'],
      trim: true,
      unique: true,
      minlength: [3, 'Name must be at least 3 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    minAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'Minimum investment amount is required'],
      get: decimalGetter,
      set: decimalSetter,
    },

    maxAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: [true, 'Maximum investment amount is required'],
      get: decimalGetter,
      set: decimalSetter,
    },

    roiPercent: {
      type: Number,
      required: [true, 'ROI percentage is required'],
      min: [0, 'ROI cannot be negative'],
      max: [1000, 'ROI seems unrealistically high – please check'], // ← safety cap
    },

    durationDays: {
      type: Number,
      required: [true, 'Duration in days is required'],
      min: [1, 'Duration must be at least 1 day'],
      max: [365 * 5, 'Duration cannot exceed 5 years'], // ← reasonable business limit
    },

    // Very useful real-world fields
    isActive: {
      type: Boolean,
      default: true,
      index: true, // faster queries for active plans
    },

    description: {
      type: String,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      trim: true,
    },

    // Optional: for marketing / admin UI
    displayOrder: {
      type: Number,
      default: 999,
      min: 0,
    },

    // Optional: track who created/updated (audit trail)
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: { getters: true, virtuals: true },
    toObject: { getters: true, virtuals: true },
  }
);

// ── Business Rules Validation
investmentPlanSchema.pre('save', function (next) {
  const min = parseFloat(this.minAmount?.toString() || '0');
  const max = parseFloat(this.maxAmount?.toString() || '0');

  if (min > max) {
    return next(new Error('Minimum amount cannot be greater than maximum amount'));
  }

  if (min <= 0) {
    return next(new Error('Minimum amount must be greater than zero'));
  }

  next();
});

// Optional: Virtual for easy frontend display
investmentPlanSchema.virtual('expectedReturn').get(function () {
  const min = parseFloat(this.minAmount?.toString() || '0');
  return (min * (this.roiPercent / 100)).toFixed(2);
});

export default mongoose.model('InvestmentPlan', investmentPlanSchema);
