// backend/routes/admin.investments.routes.js
import express from 'express';
import mongoose from 'mongoose';
import auth from '../middleware/auth.middleware.js';
import admin from '../middleware/admin.middleware.js';
import Investment from '../models/Investment.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js'; // optional but recommended

const router = express.Router();

/**
 * @route   GET /api/admin/investments
 * @desc    Get all investments (paginated, filtered) - Admin only
 * @access  Private (Admin)
 */
router.get('/', auth, admin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      userId,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const query = {};

    // Optional filters
    if (status) query.status = status;
    if (userId && mongoose.isValidObjectId(userId)) query.user = userId;

    const skip = (Number(page) - 1) * Number(limit);
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const investments = await Investment.find(query)
      .populate('user', 'username email') // ← better fields than walletBalance
      .sort(sort)
      .skip(skip)
      .limit(Number(limit))
      .lean(); // faster read-only query

    const total = await Investment.countDocuments(query);

    res.json({
      success: true,
      data: investments,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit),
        limit: Number(limit)
      }
    });
  } catch (err) {
    console.error('[Admin Investments Error]:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch investments',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
});

/**
 * @route   GET /api/admin/investments/:id
 * @desc    Get detailed single investment + related transactions
 * @access  Private (Admin)
 */
router.get('/:id', auth, admin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid investment ID'
      });
    }

    const investment = await Investment.findById(req.params.id)
      .populate('user', 'username email walletBalance lockedPrincipal accruedROI')
      .lean();

    if (!investment) {
      return res.status(404).json({
        success: false,
        message: 'Investment not found'
      });
    }

    // Optional: Fetch related transactions (very useful for admin)
    const transactions = await Transaction.find({
      relatedId: investment._id,
      relatedModel: 'Investment'
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.json({
      success: true,
      data: {
        investment,
        relatedTransactions: transactions
      }
    });
  } catch (err) {
    console.error('[Admin Single Investment Error]:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch investment details'
    });
  }
});

/**
 * @route   PATCH /api/admin/investments/:id/status
 * @desc    Admin manually changes investment status (e.g. force complete)
 * @access  Private (Admin)
 */
router.patch('/:id/status', auth, admin, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const { status } = req.body;
    const validStatuses = ['active', 'completed', 'cancelled', 'paused'];

    if (!validStatuses.includes(status)) {
      throw new Error('Invalid status');
    }

    const investment = await Investment.findById(req.params.id).session(session);
    if (!investment) throw new Error('Investment not found');

    // Optional: Add business logic (e.g. only super-admin can cancel)
    investment.status = status;
    if (status === 'completed') {
      investment.completedAt = new Date();
    }

    await investment.save({ session });

    // Optional: Log status change
    await Transaction.create([{
      user: investment.user,
      type: 'admin_action',
      amount: mongoose.Types.Decimal128.fromString('0'),
      currency: 'USDT',
      status: 'completed',
      description: `Admin changed investment status to ${status}`,
      relatedId: investment._id,
      relatedModel: 'Investment'
    }], { session });

    await session.commitTransaction();

    res.json({
      success: true,
      message: `Investment status updated to ${status}`,
      data: investment
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).json({
      success: false,
      message: err.message || 'Failed to update investment status'
    });
  } finally {
    session.endSession();
  }
});

export default router;
