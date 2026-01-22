// backend/routes/adminUsers.routes.js
import express from 'express';
import mongoose from 'mongoose';
import { protect } from '../middleware/auth.middleware.js';
import { admin } from '../middleware/admin.middleware.js';
import User from '../models/User.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();

// Helper: Validation error handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path,
        message: err.msg
      }))
    });
  }
  next();
};

/**
 * @route   GET /api/admin/users
 * @desc    Get all users (paginated, filtered) - Admin only
 * @access  Private (Admin)
 */
router.get('/', protect, admin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      role,
      status,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const query = {};

    if (role) query.role = role;
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { email: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const users = await User.find(query)
      .select('-password -__v') // Never expose password
      .sort(sort)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: users,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit),
        limit: Number(limit)
      }
    });
  } catch (err) {
    console.error('[Admin Users List Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
});

/**
 * @route   GET /api/admin/users/:id
 * @desc    Get detailed user information - Admin only
 * @access  Private (Admin)
 */
router.get('/:id', protect, admin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const user = await User.findById(req.params.id)
      .select('-password -__v')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch user' });
  }
});

/**
 * @route   PATCH /api/admin/users/:id
 * @desc    Update user details/status/role - Admin only
 * @access  Private (Admin)
 */
router.patch(
  '/:id',
  protect,
  admin,
  [
    body('status')
      .optional()
      .isIn(['active', 'suspended', 'banned'])
      .withMessage('Invalid status'),
    body('role')
      .optional()
      .isIn(['user', 'admin', 'super-admin'])
      .withMessage('Invalid role'),
    body('email')
      .optional()
      .isEmail()
      .withMessage('Invalid email'),
    handleValidationErrors
  ],
  async (req, res) => {
    const session = await mongoose.startSession();

    try {
      session.startTransaction();

      if (!mongoose.isValidObjectId(req.params.id)) {
        throw new Error('Invalid user ID');
      }

      const user = await User.findById(req.params.id).session(session);
      if (!user) throw new Error('User not found');

      // Update allowed fields
      const { status, role, email } = req.body;

      if (status) user.status = status;
      if (role && req.user.role === 'super-admin') {
        user.role = role;
      } else if (role) {
        throw new Error('Only super-admin can change roles');
      }
      if (email) user.email = email;

      await user.save({ session });

      await session.commitTransaction();

      res.json({
        success: true,
        message: 'User updated successfully',
        data: user
      });
    } catch (err) {
      await session.abortTransaction();
      res.status(400).json({
        success: false,
        message: err.message || 'Failed to update user'
      });
    } finally {
      session.endSession();
    }
  }
);

/**
 * @route   DELETE /api/admin/users/:id
 * @desc    Soft-delete or ban a user - Admin only
 * @access  Private (Admin/Super-admin)
 */
router.delete('/:id', protect, admin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Soft delete (recommended over hard delete)
    user.status = 'banned';
    user.deletedAt = new Date();
    await user.save();

    res.json({
      success: true,
      message: 'User banned successfully'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to ban user' });
  }
});

export default router;
