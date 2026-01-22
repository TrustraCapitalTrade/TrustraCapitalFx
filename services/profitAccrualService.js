// services/profitAccrualService.js
import mongoose from 'mongoose';
import Investment from '../models/Investment.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

/**
 * Daily Profit Accrual Service
 * - Runs once per day (via cron)
 * - Single transaction for whole batch
 * - Prevents double accrual with date check
 * - Updates user balances + investment tracking
 */
export const accrueDailyProfits = async () => {
  const startTime = Date.now();
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Start of current day (UTC)

  console.log(`[Profit Accrual] Starting at ${today.toISOString()}`);

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // Find eligible investments (only those not yet accrued today)
    const investments = await Investment.find({
      status: 'active',
      startDate: { $lte: today },
      endDate: { $gte: today },
      $or: [
        { lastAccrual: { $lt: today } },   // not accrued today
        { lastAccrual: null }
      ]
    })
      .populate('plan')                    // optional – if you need plan data
      .lean()                              // faster read-only
      .session(session);

    if (!investments.length) {
      console.log('[Profit Accrual] No investments eligible today');
      await session.commitTransaction();
      return { success: true, count: 0 };
    }

    console.log(`[Profit Accrual] Processing ${investments.length} investments`);

    for (const inv of investments) {
      const principal = parseFloat(inv.amount.toString());
      const dailyRate = (inv.dailyROI || inv.plan?.roiPercent || 0) / 100;

      if (dailyRate <= 0) continue;

      // Simple daily profit (change to compound if needed)
      const dailyProfit = Number((principal * dailyRate).toFixed(8));

      // 1. Atomic user balance update
      await User.findByIdAndUpdate(
        inv.user,
        {
          $inc: {
            walletBalance: mongoose.Types.Decimal128.fromString(dailyProfit.toFixed(8)),
            accruedROI: mongoose.Types.Decimal128.fromString(dailyProfit.toFixed(8)),
            withdrawableROI: mongoose.Types.Decimal128.fromString(dailyProfit.toFixed(8))
          }
        },
        { session }
      );

      // 2. Update investment tracking
      await Investment.findByIdAndUpdate(
        inv._id,
        {
          $inc: {
            totalProfitEarned: mongoose.Types.Decimal128.fromString(dailyProfit.toFixed(8))
          },
          $set: {
            lastAccrual: today
          }
        },
        { session }
      );

      // 3. Create audit transaction record
      await Transaction.create(
        [{
          user: inv.user,
          type: 'profit_accrual',
          amount: mongoose.Types.Decimal128.fromString(dailyProfit.toFixed(8)),
          currency: 'USDT', // ← change if multi-currency
          status: 'completed',
          description: `Daily profit accrual - Investment #${inv._id}`,
          relatedId: inv._id,
          relatedModel: 'Investment'
          // balanceAfter: await calculateCurrentBalance(inv.user, session) // optional
        }],
        { session }
      );
    }

    await session.commitTransaction();

    const duration = Date.now() - startTime;
    console.log(
      `[Profit Accrual] Completed successfully – ${investments.length} accruals ` +
      `in ${duration}ms (${(duration / 1000).toFixed(2)}s)`
    );

    return { success: true, count: investments.length };

  } catch (error) {
    await session.abortTransaction();
    console.error('[Profit Accrual] CRITICAL FAILURE:', error);
    // Optional: alert admins (email/Slack/Discord/webhook)
    return { success: false, error: error.message };
  } finally {
    session.endSession();
  }
};

// Optional helper (if you want accurate balanceAfter)
async function calculateCurrentBalance(userId, session) {
  // Implement real balance calculation from transactions if needed
  return mongoose.Types.Decimal128.fromString('0'); // placeholder
}
