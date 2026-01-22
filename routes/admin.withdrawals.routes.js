// backend/routes/admin.withdrawals.routes.js
import express from 'express';
import mongoose from 'mongoose';
import { protect } from '../middleware/auth.middleware.js';
import { admin } from '../middleware/admin.middleware.js';
import Withdrawal from '../models/Withdrawal.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

const router = express.Router();

/**
 * @route   GET /api/admin/withdrawals/pending
 * @desc    Get paginated list of pending withdrawals - Admin only
 * @access  Private (Admin)
 */
router.get('/pending', protect, admin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      minAmount,
      maxAmount
    } = req.query;

    const query = { status: 'pending' };

    // Optional amount range filter
    if (minAmount || maxAmount) {
      query.amount = {};
      if (minAmount) query.amount.$gte = Number(minAmount);
      if (maxAmount) query.amount.$lte = Number(maxAmount);
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const withdrawals = await Withdrawal.find(query)
      .populate('user', 'username email')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await Withdrawal.countDocuments(query);

    res.json({
      success: true,
      data: withdrawals,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit),
        limit: Number(limit)
      }
    });
  } catch (err) {
    console.error('[Admin Pending Withdrawals Error]:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending withdrawals'
    });
  }
});

/**
 * @route   POST /api/admin/withdrawals/:id/approve
 * @desc    Approve withdrawal + deduct balance atomically - Admin only
 * @access  Private (Admin)
 */
router.post('/:id/approve', protect, admin, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new Error('Invalid withdrawal ID');
    }

    const withdrawal = await Withdrawal.findById(req.params.id).session(session);
    if (!withdrawal || withdrawal.status !== 'pending') {
      throw new Error('Withdrawal not found or already processed');
    }

    // Atomic balance check & deduction
    const user = await User.findOneAndUpdate(
      {
        _id: withdrawal.user,
        balance: { $gte: withdrawal.amount }
      },
      {
        $inc: {
          balance: mongoose.Types.Decimal128.fromString(
            (-parseFloat(withdrawal.amount.toString())).toFixed(8)
          )
        }
      },
      { new: true, session }
    );

    if (!user) {
      throw new Error('Insufficient balance or user not found');
    }

    // Update withdrawal status
    withdrawal.status = 'approved';
    withdrawal.approvedBy = req.user._id;
    withdrawal.processedAt = new Date();
    await withdrawal.save({ session });

    // Audit trail
    await Transaction.create([{
      user: withdrawal.user,
      type: 'withdrawal_approved',
      amount: withdrawal.amount,
      currency: withdrawal.currency || 'USDT',
      status: 'completed',
      description: 'Withdrawal approved by admin',
      relatedId: withdrawal._id,
      relatedModel: 'Withdrawal'
    }], { session });

    await session.commitTransaction();

    res.json({
      success: true,
      message: 'Withdrawal approved and balance deducted',
      withdrawal
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).json({
      success: false,
      message: err.message || 'Failed to approve withdrawal'
    });
  } finally {
    session.endSession();
  }
});

/**
 * @route   POST /api/admin/withdrawals/:id/reject
 * @desc    Reject a pending withdrawal - Admin only
 * @access  Private (Admin)
 */
router.post('/:id/reject', protect, admin, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new Error('Invalid withdrawal ID');
    }

    const withdrawal = await Withdrawal.findById(req.params.id).session(session);
    if (!withdrawal || withdrawal.status !== 'pending') {
      throw new Error('Withdrawal not found or already processed');
    }

    withdrawal.status = 'rejected';
    withdrawal.rejectedBy = req.user._id;
    withdrawal.rejectionReason = req.body.reason || 'Admin decision';
    withdrawal.processedAt = new Date();
    await withdrawal.save({ session });

    // Optional: Log rejection in transactions
    await Transaction.create([{
      user: withdrawal.user,
      type: 'withdrawal_rejected',
      amount: withdrawal.amount,
      currency: withdrawal.currency || 'USDT',
      status: 'rejected',
      description: `Withdrawal rejected: ${withdrawal.rejectionReason}`,
      relatedId: withdrawal._id,
      relatedModel: 'Withdrawal'
    }], { session });

    await session.commitTransaction();

    res.json({
      success: true,
      message: 'Withdrawal rejected successfully',
      withdrawal
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).json({
      success: false,
      message: err.message || 'Failed to reject withdrawal'
    });
  } finally {
    session.endSession();
  }
});

export default router;
