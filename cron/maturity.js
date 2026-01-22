import cron from 'node-cron';
import mongoose from 'mongoose';
import Investment from '../models/Investment.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

const MATURITY_CRON = '*/10 * * * *'; // Every 10 minutes (UTC)

const processMaturedInvestments = async () => {
  const FRONTEND_URL = process.env.FRONTEND_URL || 'https://trustracapitalfx.managementcare2.workers.dev';
  const startTime = Date.now();
  const now = new Date();

  console.log(`[Maturity] Checking matured investments at ${now.toISOString()}`);

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // 1. Fetch matured investments
    const matured = await Investment.find({
      status: 'active',
      endDate: { $lte: now }
    }).session(session);

    if (matured.length === 0) {
      await session.commitTransaction();
      return;
    }

    console.log(`[Maturity] Found ${matured.length} matured investments`);

    for (const inv of matured) {
      const principal = parseFloat(inv.amount.toString());
      const profit = parseFloat(inv.totalProfitEarned?.toString() || '0');
      const totalReturn = Number((principal + profit).toFixed(8));

      // 2. Atomic update to User balances
      // - Principal returns to walletBalance
      // - Principal is deducted from lockedPrincipal
      await User.findByIdAndUpdate(
        inv.user,
        {
          $inc: {
            walletBalance: mongoose.Types.Decimal128.fromString(totalReturn.toString()),
            lockedPrincipal: mongoose.Types.Decimal128.fromString((principal * -1).toString())
          }
        },
        { session }
      );

      // 3. Mark investment as completed
      await Investment.findByIdAndUpdate(
        inv._id,
        { $set: { status: 'completed' } },
        { session }
      );

      // 4. Create Transaction Record with Frontend Link
      await Transaction.create(
        [{
          user: inv.user,
          type: 'maturity_return',
          amount: mongoose.Types.Decimal128.fromString(totalReturn.toString()),
          currency: 'USDT',
          status: 'completed',
          description: `Maturity payout for Investment #${inv._id}`,
          relatedId: inv._id,
          relatedModel: 'Investment',
          metadata: {
            // Updated: Direct link for the Frontend Dashboard
            viewUrl: `${FRONTEND_URL}/investments/history`,
            processedAt: now.toISOString()
          }
        }],
        { session }
      );
    }

    await session.commitTransaction();
    console.log(`[Maturity] Processed ${matured.length} items in ${Date.now() - startTime}ms`);

  } catch (error) {
    if (session.inAtomicity()) await session.abortTransaction();
    console.error('[Maturity] CRITICAL FAILURE:', error);
  } finally {
    session.endSession();
  }
};

/**
 * Start the Maturity Cron Job
 */
export default function startMaturityCron() {
  cron.schedule(MATURITY_CRON, processMaturedInvestments, {
    scheduled: true,
    timezone: 'UTC'
  });
  console.log(`[Maturity Cron] Initialized: Running every 10 minutes`);
}
