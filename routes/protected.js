// routes/protected.js
import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

// Any logged-in user
router.get('/profile', authenticate, (req, res) => {
  res.json(req.user);
});

// Admin only
router.get('/users', [authenticate, requireAdmin], async (req, res) => {
  const users = await User.find().select('-password');
  res.json(users);
});

export default router;
