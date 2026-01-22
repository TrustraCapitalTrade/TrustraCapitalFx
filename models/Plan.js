import mongoose, { Schema } from 'mongoose';

const decimalGetter = (v) => (v ? parseFloat(v.toString()) : 0);

const decimalSetter = (v) => {
  if (v == null) return null;
  const str = v.toString().trim();
  
  // Extra safety layer against invalid inputs
  if (isNaN(parseFloat(str)) || str === '') {
    throw new Error('Invalid monetary value for plan amount');
  }
  
  return mongoose.Types.Decimal128.fromString(str);
};

const planSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
      unique: true,
      minlength: [3, 'Name must be at least 3 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
      index: true,
    },

    minAmount: {
      type: Schema.Types.Decimal128,
      required: [true, 'Minimum investment amount is required'],
      get: decimalGetter,
      set: decimalSetter,
    },

    maxAmount: {
      type: Schema.Types.Decimal128,
      required: [true, 'Maximum investment amount is required'],
      get: decimalGetter,
      set: decimalSetter,
    },

    roiPercent: {
      type: Number,
      required: [true, 'ROI percentage is required'],
      min: [0, 'ROI cannot be negative'],
      max: [500, 'ROI value seems unusually high — please verify'], // ← safety cap
    },

    // Changed from durationHours → more flexible and common in investment platforms
    durationDays: {
      type: Number,
      required: [true, 'Duration in days is required'],
      min: [1, 'Duration must be at least 1 day'],
      max: [365 * 3, 'Maximum duration is 3 years'], // ← reasonable business limit
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true, // Faster queries when listing available plans
    },

    // Very useful real-world additions
    description: {
      type: String,
      maxlength: [600, 'Description too long'],
      trim: true,
    },

    displayOrder: {
      type: Number,
      default: 999,
      min: 0,
    },

    // Optional audit fields
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { getters: true, virtuals: true },
    toObject: { getters: true, virtuals: true },
  }
);

// ──────────────────────────────────────────────
//           Business Rules Validation
// ──────────────────────────────────────────────
planSchema.pre('save', function (next) {
  const min = parseFloat(this.minAmount?.toString() || '0');
  const max = parseFloat(this.maxAmount?.toString() || '0');

  // 1. Min cannot exceed Max
  if (min > max) {
    return next(
      new Error(
        `Invalid plan configuration: Minimum amount (${min}) cannot be greater than maximum amount (${max})`
      )
    );
  }

  // 2. Minimum amount should be positive
  if (min <= 0) {
    return next(new Error('Minimum investment amount must be greater than zero'));
  }

  // 3. Optional: prevent extremely small increments
  if (max - min < 1) {
    return next(new Error('The range between min and max amount should be meaningful'));
  }

  next();
});

// Optional virtual: quick estimated return for $1000 (for admin UI / marketing)
planSchema.virtual('estimatedReturn1000').get(function () {
  const amount = 1000;
  return (amount * (this.roiPercent / 100) * (this.durationDays || 30)).toFixed(2);
});

export default mongoose.model('Plan', planSchema);
