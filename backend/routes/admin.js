<<<<<<< HEAD
// POST /api/admin/promote-to-admin/:userId
router.post('/promote-to-admin/:userId', authAdmin, async (req, res) => {
  const { userId } = req.params;

  try {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format' });
    }

    if (userId === req.admin.id.toString()) {
      return res.status(400).json({ success: false, message: 'You are already an admin' });
    }

    const user = await User.findById(userId).select('email role');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'User is already an admin' });
    }

    user.role = 'admin';
    await user.save();

    await Transaction.create({
      user: user._id,
      type: 'role_change',
      amount: 0,
      currency: 'USD',
      status: 'confirmed',
      description: `User promoted to admin by ${req.admin.email}`
    });

    res.json({
      success: true,
      message: `User ${user.email} has been promoted to admin`,
      userId,
      newRole: 'admin'
    });
  } catch (err) {
    console.error('Admin promote error:', {
      message: err.message,
      stack: err.stack,
      targetUserId: userId,
      adminId: req.admin?.id
    });

    const isDev = process.env.NODE_ENV !== 'production';
    res.status(500).json({
      success: false,
      message: 'Failed to promote user',
      error: isDev ? err.message : undefined
    });
  }
});
=======
// routes/admin.js
import express from 'express';
import User from '../models/User.js';
import { verifyAdmin } from '../middleware/auth.js';
const router = express.Router();

// Adjust invested balance
router.put('/user/:id/investment', verifyAdmin, async (req, res) => {
  const { amount, action } = req.body;
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (action === 'add') user.invested += amount;
    else if (action === 'subtract') user.invested -= amount;

    await user.save();
    res.json({ success: true, user });
  } catch {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

export default router;
>>>>>>> 5be563b (Initial frontend commit: React/Vite app with auth, dashboard, and Render backend integration)
