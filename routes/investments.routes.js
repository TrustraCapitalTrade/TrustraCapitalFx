// backend/routes/investments.routes.js
import express from 'express';
import mongoose from 'mongoose';
import { protect } from '../middleware/auth.middleware.js';
import { admin } from '../middleware/admin.middleware.js';
import Investment from '../models/Investment.js';
import Plan from '../models/Plan.js';           // ← standardized name (was InvestmentPlan)
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

const router = express.Router();

// ───────────────────────────────────────────────────────────────
// Public: List active investment plans
// ───────────────────────────────────────────────────────────────
router.get('/plans', async (req, res) => {
  try {
    const plans = await Plan.find({ isActive: true }) // ← use isActive (recommended field)
      .select('name minAmount maxAmount roiPercent durationHours description displayOrder')
      .sort({ displayOrder: 1, createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: plans.length,
      data: plans
    });
  } catch (err) {
    console.error('[Plans List Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch plans' });
  }
});

// ───────────────────────────────────────────────────────────────
// Admin: Create new investment plan
// ───────────────────────────────────────────────────────────────
router.post('/plans', protect, admin, async (req, res) => {
  try {
    const plan = await Plan.create({
      ...req.body,
      addedBy: req.user._id // ← audit trail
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

// ───────────────────────────────────────────────────────────────
// Private: User creates new investment (atomic)
// ───────────────────────────────────────────────────────────────
router.post('/', protect, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { planId, amount } = req.body;
      const investAmount = Number(amount);

      if (isNaN(investAmount) || investAmount <= 0) {
        throw new Error('Invalid investment amount');
      }

      // 1. Fetch active plan
      const plan = await Plan.findOne({ _id: planId, isActive: true }).session(session);
      if (!plan) throw new Error('Plan not found or inactive');

      // 2. Validate amount range (safe comparison)
      const min = parseFloat(plan.minAmount.toString());
      const max = parseFloat(plan.maxAmount.toString());

      if (investAmount < min || investAmount > max) {
        throw new Error(`Amount must be between ${min} and ${max}`);
      }

      // 3. Atomic balance check + deduction
      const user = await User.findOneAndUpdate(
        {
          _id: req.user.id,
          walletBalance: { $gte: investAmount }
        },
        {
          $inc: {
            walletBalance: mongoose.Types.Decimal128.fromString((-investAmount).toFixed(8)),
            lockedPrincipal: mongoose.Types.Decimal128.fromString(investAmount.toFixed(8))
          }
        },
        { new: true, session }
      );

      if (!user) throw new Error('Insufficient balance');

      // 4. Calculate end date & daily ROI
      const endDate = new Date();
      endDate.setHours(endDate.getHours() + plan.durationHours);

      const dailyROI = plan.roiPercent / (plan.durationHours / 24); // accurate daily rate

      // 5. Create investment record
      const [investment] = await Investment.create([{
        user: req.user.id,
        plan: plan._id,
        planSnapshot: {  // ← important: protects against future plan changes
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

      // 6. Create audit transaction record
      await Transaction.create([{
        userId: req.user.id,
        type: 'investment',
        amount: mongoose.Types.Decimal128.fromString((-investAmount).toFixed(8)),
        currency: 'USDT',
        status: 'completed',
        description: `Invested in ${plan.name} plan`,
        relatedId: investment._id,
        relatedModel: 'Investment'
      }], { session });
    });

    // Fetch updated user for response
    const updatedUser = await User.findById(req.user.id).select('walletBalance lockedPrincipal');

    res.status(201).json({
      success: true,
      message: 'Investment created successfully',
      newWalletBalance: parseFloat(updatedUser.walletBalance.toString()),
      newLockedPrincipal: parseFloat(updatedUser.lockedPrincipal.toString())
    });

  } catch (err) {
    await session.abortTransaction();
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
router.get('/my', protect, async (req, res) => {
  try {
    const investments = await Investment.find({ user: req.user.id })
      .populate('plan', 'name roiPercent durationHours')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: investments.length,
      data: investments
    });
  } catch (err) {
    console.error('[User Investments Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch investments' });
  }
});

export default router;
