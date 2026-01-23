// server.js
// TrustraCapitalTrade Backend API
// Single-file Express + MongoDB + JWT authentication
// Serves React SPA in production from ./frontend/dist
// Optimized for Render Web Service deployment

import express from 'express';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import dotenv from 'dotenv';

dotenv.config();

// ────────────────────────────────────────────────
//               ENVIRONMENT VALIDATION
// ────────────────────────────────────────────────
if (!process.env.MONGO_URI) {
  console.error('CRITICAL: MONGO_URI is not defined');
  process.exit(1);
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('CRITICAL: JWT_SECRET missing or too weak (min 32 characters)');
  process.exit(1);
}

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ────────────────────────────────────────────────
//               SECURITY & MIDDLEWARE
// ────────────────────────────────────────────────
app.use(helmet());
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// CORS configuration
const allowedOrigins = [
  'https://your-trustra-app.vercel.app',  // ← REPLACE with your actual production domain
  'http://localhost:5173',                // Vite dev
  'http://localhost:3000'                 // CRA / other dev
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS policy'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Handle preflight OPTIONS requests
app.options('*', cors());

// Rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { success: false, message: 'Too many requests – please try again later.' },
  standardHeaders: true,
  legacyHeaders: false
});

const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 5,
  message: { success: false, message: 'Too many login/register attempts – wait 10 minutes.' },
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', globalLimiter);
app.use(['/api/auth/login', '/api/auth/register'], authLimiter);

// ────────────────────────────────────────────────
//                   DATABASE CONNECTION
// ────────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI, {
  serverSelectionTimeoutMS: 5000
})
  .then(() => console.log('MongoDB connected successfully'))
  .catch(err => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });

// ────────────────────────────────────────────────
//                     MODELS
// ────────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  balance: { type: Number, default: 0, min: 0 },
  plan: {
    type: String,
    default: 'Rio',
    enum: ['Rio', 'Starter', 'Pro', 'Premium', 'Elite', 'VIP', 'Diamond', 'Platinum', 'Legend']
  },
  btcWallet: { type: String, sparse: true }, // unique only when value exists
  isAdmin: { type: Boolean, default: false },
  isVerified: { type: Boolean, default: true }
}, { timestamps: true });

const transactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['deposit', 'withdrawal', 'investment', 'profit', 'adjustment'], required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'completed' },
  description: String,
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Transaction = mongoose.model('Transaction', transactionSchema);

// ────────────────────────────────────────────────
//                   JWT UTILITY
// ────────────────────────────────────────────────
const signToken = (user) => jwt.sign(
  { id: user._id, email: user.email, isAdmin: user.isAdmin },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

// ────────────────────────────────────────────────
//                 AUTH MIDDLEWARE
// ────────────────────────────────────────────────
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  try {
    req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

const adminOnly = (req, res, next) => {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  next();
};

// ────────────────────────────────────────────────
//                     ROUTES
// ────────────────────────────────────────────────

// Health check (Render monitoring + DB ping)
app.get('/api/health', async (req, res) => {
  try {
    await mongoose.connection.db.admin().ping();
    res.json({ success: true, status: 'ok', uptime: process.uptime() });
  } catch {
    res.status(503).json({ success: false, status: 'database_unreachable' });
  }
});

// ─── Auth ───
app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { email, password, plan = 'Rio' } = req.body;

    if (!email || !password || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Email and password (≥8 chars) required' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const user = await User.create({
      email: email.toLowerCase().trim(),
      password: await bcrypt.hash(password, 12),
      plan
      // btcWallet should be generated uniquely per user in real production
    });

    const token = signToken(user);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: {
        id: user._id,
        email: user.email,
        plan: user.plan,
        balance: user.balance,
        isAdmin: user.isAdmin
      }
    });
  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = signToken(user);

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        plan: user.plan,
        balance: user.balance,
        isAdmin: user.isAdmin
      }
    });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ─── Protected user route ───
app.get('/api/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ─── Admin balance update ───
app.post('/api/admin/update-balance', protect, adminOnly, async (req, res) => {
  try {
    const { userId, newBalance, description = 'Admin balance adjustment' } = req.body;

    if (!userId || typeof newBalance !== 'number' || newBalance < 0 || newBalance > 1_000_000) {
      return res.status(400).json({ success: false, message: 'Invalid balance (0 – 1,000,000)' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const delta = newBalance - user.balance;
    user.balance = newBalance;
    await user.save({ runValidators: true });

    await Transaction.create({
      userId,
      type: 'adjustment',
      amount: delta,
      description,
      performedBy: req.user.id,
      status: 'completed'
    });

    res.json({
      success: true,
      message: 'Balance updated successfully',
      user: { ...user.toObject(), password: undefined }
    });
  } catch (err) {
    console.error('Update balance error:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ────────────────────────────────────────────────
//           SERVE REACT SPA IN PRODUCTION
// ────────────────────────────────────────────────
if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(__dirname, 'frontend', 'dist');

  app.use(express.static(distPath));

  // SPA fallback – serve index.html for all non-API routes
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'), (err) => {
      if (err) {
        console.error('Failed to serve index.html:', err.message);
        res.status(500).json({ success: false, message: 'Frontend not available' });
      }
    });
  });
}

// ────────────────────────────────────────────────
//               GLOBAL ERROR HANDLER
// ────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.stack);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// ────────────────────────────────────────────────
//                     START SERVER
// ────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(
    `TrustraCapitalTrade server running on port \( {PORT} in \){process.env.NODE_ENV || 'development'} mode`
  );
});
