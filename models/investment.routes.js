// backend/routes/investments.routes.js
import express from 'express';
import mongoose from 'mongoose';
import auth from '../middleware/auth.js';
import admin from '../middleware/admin.js';
import Investment from '../models/Investment.js';
import Plan from '../models/Plan.js'; // ← Standardized name (was InvestmentPlan)
import User from '../models/User.js';
import Transaction from '../models/Transaction.js'; // ← For full audit trail

const router = express.Router();

/**
 * @route   GET /api/investments/plans
 * @desc    Get all active investment plans (public)
 * @access  Public
 */
router.get('/plans', async (req, res) => {
  try {
    const plans = await Plan.find({ isActive: true }) // ← Use isActive (your improved model)
      .select('name minAmount maxAmount roiPercent durationDays description')
      .sort({ displayOrder: 1, createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: plans.length,
      data: plans
    });
  } catch (err) {
    console.error('[Plans Fetch Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch plans' });
  }
});

/**
 * @route   POST /api/investments/plans
 * @desc    Admin creates a new investment plan
 * @access  Private (Admin only)
 */
router.post('/plans', auth, admin, async (req, res) => {
  try {
    const plan = await Plan.create({
      ...req.body,
      addedBy: req.user._id // ← Audit who created it
    });

    res.status(201).json({
      success: true,
      message: 'Plan created successfully',
      data: plan
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err.message || 'Failed to create plan'
    });
  }
});

/**
 * @route   POST /api/investments
 * @desc    Authenticated user creates a new investment
 * @access  Private
 * @security Uses MongoDB transaction for ACID compliance
 */
router.post('/', auth, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const { planId, amount } = req.body;
    const investAmount = Number(amount);

    if (isNaN(investAmount) || investAmount <= 0) {
      throw new Error('Invalid investment amount');
    }

    // 1. Fetch active plan
    const plan = await Plan.findOne({ _id: planId, isActive: true }).session(session);
    if (!plan) {
      throw new Error('Plan not found or inactive');
    }

    // 2. Validate amount range (using getters for safe comparison)
    const min = parseFloat(plan.minAmount.toString());
    const max = parseFloat(plan.maxAmount.toString());

    if (investAmount < min || investAmount > max) {
      throw new Error(`Investment amount must be between ${min} and ${max}`);
    }

    // 3. Atomic balance check & deduction
    const user = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        walletBalance: { $gte: investAmount }
      },
      {
        $inc: {
          walletBalance: mongoose.Types.Decimal128.fromString((-investAmount).toFixed(8)),
          lockedPrincipal: mongoose.Types.Decimal128.fromString(investAmount.toFixed(8))
        }
      },
      { session, new: true }
    );

    if (!user) {
      throw new Error('Insufficient balance');
    }

    // 4. Calculate end date & daily ROI
    const endDate = new Date();
    endDate.setHours(endDate.getHours() + plan.durationHours);

    const dailyROI = plan.roiPercent / (plan.durationHours / 24); // Accurate daily rate

    // 5. Create investment
    const [investment] = await Investment.create([{
      user: req.user._id,
      plan: plan._id,
      planSnapshot: {
        name: plan.name,
        roiPercent: plan.roiPercent,
        durationHours: plan.durationHours,
        minAmount: plan.minAmount,
        maxAmount: plan.maxAmount
      },
      amount: mongoose.Types.Decimal128.fromString(investAmount.toFixed(8)),
      dailyROI,
      startDate: new Date(),
      endDate,
      status: 'active'
    }], { session });

    // 6. Audit trail: Create transaction record
    await Transaction.create([{
      user: req.user._id,
      type: 'investment',
      amount: mongoose.Types.Decimal128.fromString((-investAmount).toFixed(8)),
      currency: 'USDT',
      status: 'completed',
      description: `Investment in ${plan.name} plan`,
      relatedId: investment._id,
      relatedModel: 'Investment'
    }], { session });

    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: 'Investment created successfully',
      data: investment
    });

  } catch (err) {
    await session.abortTransaction();
    console.error('[Investment Creation Error]:', err);
    res.status(400).json({
      success: false,
      message: err.message || 'Failed to create investment'
    });
  } finally {
    session.endSession();
  }
});

/**
 * @route   GET /api/investments/my
 * @desc    Get authenticated user's investment history
 * @access  Private
 */
router.get('/my', auth, async (req, res) => {
  try {
    const investments = await Investment.find({ user: req.user._id })
      .populate('plan', 'name roiPercent durationHours')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: investments.length,
      data: investments
    });
  } catch (err) {
    console.error('[My Investments Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch investments' });
  }
});

export default router;
