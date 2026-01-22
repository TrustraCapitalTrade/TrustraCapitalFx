// controllers/investmentController.js
import Investment from '../models/Investment.js';
import Plan from '../models/Plan.js'; // or InvestmentPlan
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import mongoose from 'mongoose';

export const createInvestment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { planId, amount } = req.body;
    const userId = req.user.id; // from protect middleware

    // 1. Find active plan
    const plan = await Plan.findOne({ _id: planId, isActive: true }).session(session);
    if (!plan) {
      throw new Error('Selected plan not found or inactive');
    }

    const amountNum = Number(amount);
    const min = parseFloat(plan.minAmount.toString());
    const max = parseFloat(plan.maxAmount.toString());

    // 2. Validate amount
    if (isNaN(amountNum) || amountNum < min || amountNum > max) {
      throw new Error(`Investment amount must be between ${min} and ${max}`);
    }

    // 3. Check user balance (assuming you have balance field in User)
    const user = await User.findById(userId).session(session);
    if (!user || parseFloat(user.balance?.toString() || '0') < amountNum) {
      throw new Error('Insufficient balance');
    }

    // 4. Deduct from user balance
    user.balance = mongoose.Types.Decimal128.fromString(
      (parseFloat(user.balance.toString()) - amountNum).toString()
    );
    await user.save({ session });

    // 5. Create investment
    const investment = await Investment.create(
      [{
        user: userId,
        plan: plan._id,
        planSnapshot: {
          name: plan.name,
          roiPercent: plan.roiPercent,
          durationDays: plan.durationDays,
          minAmount: plan.minAmount,
          maxAmount: plan.maxAmount
        },
        amount: mongoose.Types.Decimal128.fromString(amountNum.toString()),
        dailyROI: plan.roiPercent / plan.durationDays, // daily breakdown if needed
        durationDays: plan.durationDays,
        status: 'active'
      }],
      { session }
    );

    // 6. Record transaction
    await Transaction.create(
      [{
        user: userId,
        type: 'investment',
        amount: mongoose.Types.Decimal128.fromString((-amountNum).toString()),
        currency: 'USDT',
        description: `Investment in ${plan.name} plan`,
        status: 'completed',
        relatedId: investment[0]._id,
        relatedModel: 'Investment'
      }],
      { session }
    );

    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: 'Investment created successfully',
      investment: investment[0]
    });
  } catch (error) {
    await session.abortTransaction();
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to create investment'
    });
  } finally {
    session.endSession();
  }
};
