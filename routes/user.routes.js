// backend/routes/user.routes.js
import express from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import User from '../models/User.js';
import Investment from '../models/Investment.js';
import Transaction from '../models/Transaction.js';
import Withdrawal from '../models/Withdrawal.js';
import Deposit from '../models/Deposit.js';

const router = express.Router();

// ───────────────────────────────────────────────────────────────
//                        USER PROFILE & DASHBOARD STATS
// ───────────────────────────────────────────────────────────────

/**
 * @route   GET /api/user/profile
 * @desc    Get authenticated user's profile & balances
 * @access  Private
 */
router.get('/profile', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select('-password -__v -resetToken -resetTokenExpiry')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const totalNetWorth =
      (user.walletBalance || 0) +
      (user.lockedPrincipal || 0) +
      (user.withdrawableROI || 0);

    res.json({
      success: true,
      data: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status,
        balances: {
          walletBalance: user.walletBalance || 0,
          lockedPrincipal: user.lockedPrincipal || 0,
          accruedROI: user.accruedROI || 0,
          withdrawableROI: user.withdrawableROI || 0,
          totalNetWorth
        },
        lastLogin: user.lastLogin,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    console.error('[User Profile Error]:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/user/dashboard-stats
 * @desc    Get key dashboard statistics for user
 * @access  Private
 */
router.get('/dashboard-stats', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select(
      'balance totalProfit activeInvestments dailyYield totalDeposits totalWithdrawals pendingWithdrawals'
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      data: {
        balance: user.balance || 0,
        totalProfit: user.totalProfit || 0,
        activeInvestments: user.activeInvestments || 0,
        dailyYield: user.dailyYield || 0.84,
        totalDeposits: user.totalDeposits || 0,
        totalWithdrawals: user.totalWithdrawals || 0,
        pendingWithdrawals: user.pendingWithdrawals || 0
      }
    });
  } catch (err) {
    console.error('[Dashboard Stats Error]:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ───────────────────────────────────────────────────────────────
//                        INVESTMENT HISTORY
// ───────────────────────────────────────────────────────────────

/**
 * @route   GET /api/user/investments
 * @desc    Get user's investment history
 * @access  Private
 */
router.get('/investments', authenticate, async (req, res) => {
  try {
    const investments = await Investment.find({ user: req.user.id })
      .populate('plan', 'name roiPercent durationDays')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: investments.length,
      data: investments
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch investments' });
  }
});

// ───────────────────────────────────────────────────────────────
//                        TRANSACTION HISTORY (paginated)
// ───────────────────────────────────────────────────────────────

/**
 * @route   GET /api/user/transactions
 * @desc    Get paginated transaction history
 * @access  Private
 */
router.get('/transactions', authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 20, type } = req.query;
    const query = { userId: req.user.id };
    if (type) query.type = type;

    const skip = (Number(page) - 1) * Number(limit);

    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Transaction.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: transactions,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit),
        limit: Number(limit)
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch transactions' });
  }
});

// ───────────────────────────────────────────────────────────────
//                        WITHDRAWAL & DEPOSIT HISTORY
// ───────────────────────────────────────────────────────────────

/**
 * @route   GET /api/user/withdrawals
 * @desc    Get user's withdrawal history
 * @access  Private
 */
router.get('/withdrawals', authenticate, async (req, res) => {
  try {
    const withdrawals = await Withdrawal.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: withdrawals });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch withdrawals' });
  }
});

/**
 * @route   GET /api/user/deposits
 * @desc    Get user's deposit history
 * @access  Private
 */
router.get('/deposits', authenticate, async (req, res) => {
  try {
    const deposits = await Deposit.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: deposits });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch deposits' });
  }
});

export default router;
