// server.js
// TrustraCapitalTrade - Backend (Production-ready, 2025 best practices)

import express from 'express';
import mongoose from 'mongoose';
import path from 'path';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import mongoosePaginate from 'mongoose-paginate-v2';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

// ───── SECRET STRENGTH CHECK ─────
if (!process.env.MONGO_URI) throw new Error('MONGO_URI missing in .env');
if (!process.env.JWT_ACCESS_SECRET) throw new Error('JWT_ACCESS_SECRET missing in .env');
if (!process.env.JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET missing in .env');
if (process.env.JWT_ACCESS_SECRET.length < 48) throw new Error('JWT_ACCESS_SECRET is too weak (min 48 chars recommended)');
if (process.env.JWT_REFRESH_SECRET.length < 48) throw new Error('JWT_REFRESH_SECRET is too weak (min 48 chars recommended)');

// ───── SECURITY MIDDLEWARE ─────
app.use(helmet());
app.use(cookieParser());

// Rate limit profiles
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,                  // very strict for auth endpoints
  message: { success: false, message: 'Too many login/register attempts' },
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: { success: false, message: 'Too many requests' },
});

// ───── CORS ─────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// ───── BODY PARSING ─────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ───── DATABASE CONNECTION ─────
mongoose.connect(process.env.MONGO_URI, {
  serverSelectionTimeoutMS: 5000,
})
  .then(() => console.log('MongoDB connected → TrustraCapitalTrade'))
  .catch(err => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });

// ───── USER SCHEMA ─────
const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
    select: false,
  },
  balance: {
    type: Number,
    default: 0,
    min: 0,
  },
  plan: {
    type: String,
    enum: ['Rio', 'Bronze', 'Silver', 'Gold', 'Platinum'],
    default: 'Rio',
  },
  lastLogin: {
    type: Date,
  },
  lastLoginIP: {
    type: String,
  },
}, { timestamps: true });

userSchema.plugin(mongoosePaginate);

const User = mongoose.model('User', userSchema);

// ───── MIDDLEWARES ─────
const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

// ───── ROUTES ─────

// REGISTER
app.post('/api/auth/register',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Invalid email format'),
    body('password')
      .isLength({ min: 10, max: 128 }).withMessage('Password must be 10–128 characters')
      .matches(/\d/).withMessage('Password must contain at least one number')
      .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    if (await User.findOne({ email })) {
      return res.status(409).json({ success: false, message: 'Email already in use' });
    }

    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ email, password: hashed });

    const accessToken = jwt.sign({ id: user._id }, process.env.JWT_ACCESS_SECRET, { expiresIn: '20m' });
    const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '30d' });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    res.status(201).json({
      success: true,
      accessToken,
      user: { email: user.email, balance: user.balance, plan: user.plan },
    });
  }
);

// LOGIN
app.post('/api/auth/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Update last login
    user.lastLogin = new Date();
    user.lastLoginIP = req.ip;
    await user.save();

    const accessToken = jwt.sign({ id: user._id }, process.env.JWT_ACCESS_SECRET, { expiresIn: '20m' });
    const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '30d' });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      accessToken,
      user: { email: user.email, balance: user.balance, plan: user.plan },
    });
  }
);

// REFRESH TOKEN
app.post('/api/auth/refresh', async (req, res) => {
  const refreshToken = req.cookies.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({ success: false, message: 'No refresh token provided' });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) throw new Error('User not found');

    const newAccessToken = jwt.sign({ id: user._id }, process.env.JWT_ACCESS_SECRET, { expiresIn: '20m' });

    res.json({ success: true, accessToken: newAccessToken });
  } catch (err) {
    res.clearCookie('refreshToken');
    return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
  }
});

// LOGOUT (clear cookie)
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out' });
});

// GET CURRENT USER
app.get('/api/me', authMiddleware, (req, res) => {
  const { email, balance, plan, lastLogin } = req.user;
  res.json({
    success: true,
    user: { email, balance, plan, lastLogin },
  });
});

// EXAMPLE – Protected balance update (DEPOSIT)
// In real app → this should be called only after payment gateway webhook confirmation
app.post('/api/balance/deposit',
  authMiddleware,
  [
    body('amount').isFloat({ min: 1, max: 100000 }).withMessage('Amount must be between 1 and 100,000'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { amount } = req.body;

    try {
      const user = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { balance: amount } },
        { new: true, runValidators: true }
      );

      res.json({ success: true, balance: user.balance });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Failed to update balance' });
    }
  }
);

// ───── SERVE FRONTEND ─────
const distPath = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'), err => {
    if (err) {
      console.error('Frontend serve error:', err);
      res.status(500).send('Frontend build not found');
    }
  });
});

// ───── GLOBAL ERROR HANDLER ─────
app.use((err, req, res, next) => {
  console.error(err);

  const status = err.status || 500;
  const message = isProduction
    ? 'Internal server error'
    : (err.message || 'Internal server error');

  res.status(status).json({
    success: false,
    message,
    ...(isProduction ? {} : { stack: err.stack }),
  });
});

// ───── START ─────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TrustraCapitalTrade backend → http://localhost:${PORT}`);
  console.log(`Environment: ${isProduction ? 'production' : 'development'}`);
});
