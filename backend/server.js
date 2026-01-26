// server.js
// TrustraCapitalTrade - Backend (Production-ready, 2025 standards)

import express from 'express';
import mongoose from 'mongoose';
import path from 'path';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { body, validationResult } from 'express-validator';
import { fileURLToPath } from 'url';
import mongoosePaginate from 'mongoose-paginate-v2';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

// ───── ENV VALIDATION ─────
if (!process.env.MONGO_URI) throw new Error('MONGO_URI missing');
if (!process.env.JWT_ACCESS_SECRET) throw new Error('JWT_ACCESS_SECRET missing');
if (!process.env.JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET missing');
if (process.env.JWT_ACCESS_SECRET.length < 48) throw new Error('JWT_ACCESS_SECRET too weak');

// ───── SECURITY MIDDLEWARE ─────
app.use(helmet());
app.use(cookieParser());

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests' },
});
app.use('/api/', apiLimiter);

// ───── DATABASE ─────
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected → TrustraCapitalTrade'))
  .catch(err => {
    console.error('MongoDB failed:', err);
    process.exit(1);
  });

// ───── USER MODEL ─────
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  balance: { type: Number, default: 0, min: 0 },
  plan: { 
    type: String, 
    enum: ['Rio', 'Bronze', 'Silver', 'Gold', 'Platinum'], 
    default: 'Rio' 
  },
}, { timestamps: true });

userSchema.plugin(mongoosePaginate);

const User = mongoose.model('User', userSchema);

// ───── AUTH MIDDLEWARE ─────
const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ success: false, message: 'No token' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) return res.status(404).json({ success: false, message: 'User not found' });
    next();
  } catch (err) {
    res.status(401).json({ success: false, message: 'Invalid/expired token' });
  }
};

// ───── REGISTER ─────
app.post('/api/auth/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 10 }).matches(/\d/).matches(/[A-Z]/),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

    const { email, password } = req.body;

    try {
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
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });

      res.status(201).json({
        success: true,
        accessToken,
        user: { email, balance: user.balance, plan: user.plan },
      });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Server error' });
    }
  }
);

// ───── LOGIN ─────
app.post('/api/auth/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

    const { email, password } = req.body;

    try {
      const user = await User.findOne({ email }).select('+password');
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }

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
    } catch (err) {
      res.status(500).json({ success: false, message: 'Server error' });
    }
  }
);

// ───── REFRESH TOKEN ─────
app.post('/api/auth/refresh', async (req, res) => {
  const refreshToken = req.cookies.refreshToken;
  if (!refreshToken) return res.status(401).json({ success: false, message: 'No refresh token' });

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ success: false, message: 'Invalid refresh token' });

    const accessToken = jwt.sign({ id: user._id }, process.env.JWT_ACCESS_SECRET, { expiresIn: '20m' });

    res.json({ success: true, accessToken });
  } catch {
    res.clearCookie('refreshToken');
    res.status(401).json({ success: false, message: 'Invalid/expired refresh token' });
  }
});

// ───── LOGOUT ─────
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out' });
});

// ───── GET CURRENT USER ─────
app.get('/api/me', authMiddleware, (req, res) => {
  res.json({
    success: true,
    user: {
      email: req.user.email,
      balance: req.user.balance,
      plan: req.user.plan,
    },
  });
});

// ───── SERVE FRONTEND ─────
const distPath = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'), err => {
    if (err) res.status(500).send('Frontend build not found');
  });
});

// ───── GLOBAL ERROR HANDLER ─────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// ───── START ─────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TrustraCapitalTrade running on port \( {PORT} ( \){isProduction ? 'production' : 'dev'})`);
});
