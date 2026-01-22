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

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ================== SECURITY & MIDDLEWARE ==================
app.use(helmet());
app.use(express.json({ limit: '10kb' }));

// CORS – only allowed domains
app.use(cors({
  origin: [
    'https://trustra-capital-fx.vercel.app',   // your current live frontend
    'http://localhost:5173',
    'http://localhost:3000'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { msg: 'Too many requests, try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 5,
  message: { msg: 'Too many login/register attempts, try again in 10 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', globalLimiter);
app.use(['/api/auth/login', '/api/auth/register'], authLimiter);

// ================== DATABASE ==================
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected successfully'))
  .catch(err => {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  });

// ================== MODELS ==================
const userSchema = new mongoose.Schema({
  email: { type: String, unique: true, required: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  balance: { type: Number, default: 0, min: 0 },
  plan: { type: String, default: 'Rio', enum: ['Rio', 'Starter', 'Pro', 'Premium', 'Elite', 'VIP', 'Diamond', 'Platinum', 'Legend'] },
  btcWallet: { type: String, default: 'bc1qj4epwlwdzxsst0xeevulxxazcxx5fs64eapxvq' },
  isAdmin: { type: Boolean, default: false },
  isVerified: { type: Boolean, default: true },
}, { timestamps: true });

const transactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['deposit', 'withdrawal', 'investment', 'profit', 'adjustment'], required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
  description: String,
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Transaction = mongoose.model('Transaction', transactionSchema);

// ================== JWT HELPER ==================
const signToken = (user) =>
  jwt.sign(
    { id: user._id, email: user.email, isAdmin: user.isAdmin },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

// ================== MIDDLEWARE ==================
const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ msg: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ msg: 'Invalid or expired token' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ msg: 'Admin access required' });
  }
  next();
};

// ================== ROUTES ==================

// REGISTER
app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { email, password, plan = 'Rio' } = req.body;

    if (!email || !password) return res.status(400).json({ msg: 'Email and password required' });
    if (password.length < 8) return res.status(400).json({ msg: 'Password must be at least 8 characters' });

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(400).json({ msg: 'Email already registered' });

    const hashed = await bcrypt.hash(password, 12);

    const user = await User.create({
      email: email.toLowerCase(),
      password: hashed,
      plan,
      btcWallet: 'bc1qj4epwlwdzxsst0xeevulxxazcxx5fs64eapxvq',
    });

    const token = signToken(user);

    res.status(201).json({
      msg: 'Account created successfully',
      token,
      user: {
        id: user._id,
        email: user.email,
        plan: user.plan,
        balance: user.balance,
        btcWallet: user.btcWallet,
        isAdmin: user.isAdmin,
      },
    });
  } catch (err) {
    console.error('REGISTER ERROR:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// LOGIN
app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ msg: 'Email and password required' });

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) return res.status(401).json({ msg: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ msg: 'Invalid credentials' });

    const token = signToken(user);

    res.json({
      msg: 'Login successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        plan: user.plan,
        balance: user.balance,
        btcWallet: user.btcWallet,
        isAdmin: user.isAdmin,
      },
    });
  } catch (err) {
    console.error('LOGIN ERROR:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// GET CURRENT USER
app.get('/api/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ msg: 'User not found' });
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ================== ADMIN ROUTES ==================
app.get('/api/admin/stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalBalanceAgg = await User.aggregate([{ $group: { _id: null, total: { $sum: '$balance' } } }]);
    const totalBalance = totalBalanceAgg[0]?.total || 0;

    const recentTransactions = await Transaction.find()
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ totalUsers, totalBalance, recentTransactions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
});

app.get('/api/admin/users', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
});

app.post('/api/admin/update-balance', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { userId, newBalance } = req.body;

    if (!userId || typeof newBalance !== 'number' || newBalance < 0) {
      return res.status(400).json({ msg: 'Invalid userId or balance' });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { balance: newBalance },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) return res.status(404).json({ msg: 'User not found' });

    res.json({ msg: 'Balance updated', user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// ================== SERVE REACT SPA (PRODUCTION) ==================
if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(__dirname, 'frontend', 'dist');
  console.log('[STATIC] Serving files from:', distPath);

  app.use(express.static(distPath));

  app.get('*', (req, res) => {
    const indexPath = path.join(distPath, 'index.html');
    console.log('[SPA] Attempting to serve index.html from:', indexPath);

    res.sendFile(indexPath, (err) => {
      if (err) {
        console.error('[ERROR] Failed to serve index.html:', err.message);
        res.status(404).json({ 
          msg: 'Frontend index.html not found – ensure frontend was built correctly' 
        });
      }
    });
  });
}

// ================== GLOBAL ERROR HANDLER ==================
app.use((err, req, res, next) => {
  console.error('Global error:', err.stack);
  res.status(500).json({ msg: 'Something went wrong on the server' });
});

// ================== START SERVER ==================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port \( {PORT} in \){process.env.NODE_ENV || 'development'} mode`);
});
