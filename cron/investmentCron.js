// backend/cron/maturity.js
import cron from 'node-cron';
import mongoose from 'mongoose';
import Investment from '../models/Investment.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

// Recommended: run every 10 minutes (balance between timeliness & load)
const MATURITY_CRON = '*/10 * * * *';

const processMaturedInvestments = async () => {
  const startTime = Date.now();
  const now = new Date();

  console.log(`[Maturity Processor] Started at ${now.toISOString()}`);

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // 1. Find matured but still active investments
    // Use lean + only needed fields for speed & memory
    const matured = await Investment.find(
      {
        status: 'active',
        endDate: { $lte: now }
      },
      'user amount totalProfitEarned'
    )
      .lean()
      .session(session);

    if (!matured.length) {
      console.log('[Maturity Processor] No matured investments found');
      await session.commitTransaction();
      return;
    }

    console.log(`[Maturity Processor] Found ${matured.length} matured investments`);

    for (const inv of matured) {
      const principal = parseFloat(inv.amount.toString());
      const profit = parseFloat(inv.totalProfitEarned.toString() || '0');
      const totalReturn = Number((principal + profit).toFixed(8));

      // Atomic update for user
      await User.findByIdAndUpdate(
        inv.user,
        {
          $inc: {
            walletBalance: mongoose.Types.Decimal128.fromString(totalReturn.toString()),
            lockedPrincipal: mongoose.Types.Decimal128.fromString((-principal).toFixed(8)),
            accruedROI: mongoose.Types.Decimal128.fromString(profit.toFixed(8))
          }
        },
        { session }
      );

      // Mark investment as completed
      await Investment.findByIdAndUpdate(
        inv._id,
        { $set: { status: 'completed' } },
        { session }
      );

      // Record maturity transaction (very important for audit)
      await Transaction.create(
        [{
          user: inv.user,
          type: 'investment_maturity',
          amount: mongoose.Types.Decimal128.fromString(totalReturn.toString()),
          currency: 'USDT',
          status: 'completed',
          description: `Maturity return: principal + profit`,
          relatedId: inv._id,
          relatedModel: 'Investment'
        }],
        { session }
      );
    }

    await session.commitTransaction();

    const duration = Date.now() - startTime;
    console.log(
      `[Maturity Processor] Completed successfully - ${matured.length} investments ` +
      `in ${duration}ms`
    );

  } catch (error) {
    await session.abortTransaction();
    console.error('[Maturity Processor] CRITICAL ERROR:', error);
    // Optional: send alert to admin (email/slack/discord)
  } finally {
    session.endSession();
  }
};

// Schedule the job
cron.schedule(MATURITY_CRON, processMaturedInvestments, {
  scheduled: true,
  timezone: 'UTC'
});

console.log(`[Maturity Processor] Scheduled every 10 minutes (UTC)`);

export default function startMaturityCron() {
  // This function is only needed for consistency with your index.js pattern
  // The schedule is already active when file is imported
}
