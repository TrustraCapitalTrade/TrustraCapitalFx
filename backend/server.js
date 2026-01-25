// server.js
// TrustraCapitalTrade - Backend (Production-ready)

import express from 'express';
import mongoose from 'mongoose';
import path from 'path';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// ───── MIDDLEWARE ─────
app.use(cors({ origin: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ───── VALIDATE ENV ─────
if (!process.env.MONGO_URI) throw new Error('MONGO_URI missing in .env');
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET missing in .env');

// ───── DATABASE CONNECTION ─────
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log(`MongoDB connected to TrustraCapitalTrade`))
  .catch(err => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });

// ───── USER MODEL ─────
import mongoosePaginate from 'mongoose-paginate-v2';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false },
  balance: { type: Number, default: 0 },
  plan: { type: String, default: 'Rio' }
}, { timestamps: true });

userSchema.plugin(mongoosePaginate);

const User = mongoose.model('User', userSchema);

// ───── AUTH ROUTES ─────
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });
  if (password.length < 8) return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });

  try {
    if (await User.findOne({ email })) return res.status(409).json({ success: false, message: 'Email already in use' });

    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ email, password: hashed });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ success: true, token, user: { email: user.email, balance: user.balance, plan: user.plan } });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });

  try {
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, token, user: { email: user.email, balance: user.balance, plan: user.plan } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ───── PROTECTED ROUTE ─────
app.get('/api/me', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ success: false, message: 'No token provided' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    res.json({ success: true, user: { email: user.email, balance: user.balance, plan: user.plan } });
  } catch {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

// ───── SERVE REACT FRONTEND ─────
const distPath = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(distPath));

// Catch-all for React Router
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'), err => {
    if (err) {
      console.error('Cannot serve frontend:', err.message);
      res.status(500).send('Frontend build not found – run `npm run build` in frontend');
    }
  });
});

// ───── START SERVER ─────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TrustraCapitalTrade backend running on port ${PORT}`);
});
