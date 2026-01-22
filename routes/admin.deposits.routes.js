// backend/routes/admin.deposits.routes.js
import express from 'express';
import mongoose from 'mongoose';
import { protect } from '../middleware/auth.middleware.js';
import { admin } from '../middleware/admin.middleware.js';
import Deposit from '../models/Deposit.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { sendEmail } from '../utils/email.js';

const router = express.Router();

/**
 * @route   GET /api/admin/deposits/pending
 * @desc    Get paginated list of pending deposits – Admin only
 * @access  Private (Admin)
 */
router.get('/pending', protect, admin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      currency,
      minAmount,
      maxAmount,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const query = { status: 'pending' };

    if (currency) query.currency = currency.toUpperCase();
    if (minAmount || maxAmount) {
      query.amount = {};
      if (minAmount) query.amount.$gte = Number(minAmount);
      if (maxAmount) query.amount.$lte = Number(maxAmount);
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const deposits = await Deposit.find(query)
      .populate('user', 'username email')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await Deposit.countDocuments(query);

    res.json({
      success: true,
      data: deposits,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit),
        limit: Number(limit)
      }
    });
  } catch (err) {
    console.error('[Admin Pending Deposits Error]:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending deposits'
    });
  }
});

/**
 * @route   POST /api/admin/deposits/:id/approve
 * @desc    Approve a pending deposit & credit user balance atomically
 * @access  Private (Admin)
 */
router.post('/:id/approve', protect, admin, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new Error('Invalid deposit ID');
    }

    const deposit = await Deposit.findById(req.params.id).session(session);
    if (!deposit) throw new Error('Deposit not found');
    if (deposit.status !== 'pending') throw new Error('Deposit already processed');

    const user = await User.findById(deposit.user).session(session);
    if (!user) throw new Error('User not found');

    // Safe Decimal128 addition
    const depositAmount = parseFloat(deposit.amount.toString());
    user.walletBalance = mongoose.Types.Decimal128.fromString(
      (parseFloat(user.walletBalance?.toString() || '0') + depositAmount).toFixed(8)
    );

    deposit.status = 'approved';
    deposit.approvedBy = req.user._id;
    deposit.processedAt = new Date();

    await user.save({ session });
    await deposit.save({ session });

    // Audit trail: Create deposit transaction record
    await Transaction.create([{
      userId: user._id,
      type: 'deposit',
      amount: deposit.amount,
      currency: deposit.currency || 'USDT',
      status: 'completed',
      description: 'Deposit approved by admin',
      reference: deposit.reference || `DEP-${Date.now()}`,
      relatedId: deposit._id,
      relatedModel: 'Deposit'
    }], { session });

    await session.commitTransaction();

    // Optional: Send email notification
    try {
      await sendEmail(
        user.email,
        'Deposit Approved ✅',
        `Your deposit of ${depositAmount.toFixed(8)} ${deposit.currency || 'USDT'} has been approved and credited to your wallet.`
      );
    } catch (emailErr) {
      console.warn('[Email Notification Failed]:', emailErr);
      // Don't fail the request if email fails
    }

    res.json({
      success: true,
      message: 'Deposit approved and balance credited',
      deposit
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).json({
      success: false,
      message: err.message || 'Failed to approve deposit'
    });
  } finally {
    session.endSession();
  }
});

/**
 * @route   POST /api/admin/deposits/:id/reject
 * @desc    Reject a pending deposit – Admin only
 * @access  Private (Admin)
 */
router.post('/:id/reject', protect, admin, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new Error('Invalid deposit ID');
    }

    const deposit = await Deposit.findById(req.params.id).session(session);
    if (!deposit) throw new Error('Deposit not found');
    if (deposit.status !== 'pending') throw new Error('Deposit already processed');

    deposit.status = 'rejected';
    deposit.rejectedBy = req.user._id;
    deposit.rejectionReason = req.body.reason || 'Admin decision';
    deposit.processedAt = new Date();

    await deposit.save({ session });

    // Optional: Log rejection in transactions
    await Transaction.create([{
      userId: deposit.user,
      type: 'deposit_rejected',
      amount: deposit.amount,
      currency: deposit.currency || 'USDT',
      status: 'rejected',
      description: `Deposit rejected: ${deposit.rejectionReason}`,
      relatedId: deposit._id,
      relatedModel: 'Deposit'
    }], { session });

    await session.commitTransaction();

    // Optional: Notify user of rejection
    const user = await User.findById(deposit.user).select('email');
    if (user?.email) {
      try {
        await sendEmail(
          user.email,
          'Deposit Rejected ❌',
          `Your deposit of ${parseFloat(deposit.amount.toString()).toFixed(8)} ${deposit.currency || 'USDT'} was rejected. Reason: ${deposit.rejectionReason}`
        );
      } catch (emailErr) {
        console.warn('[Rejection Email Failed]:', emailErr);
      }
    }

    res.json({
      success: true,
      message: 'Deposit rejected successfully',
      deposit
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).json({
      success: false,
      message: err.message || 'Failed to reject deposit'
    });
  } finally {
    session.endSession();
  }
});

export default router;
