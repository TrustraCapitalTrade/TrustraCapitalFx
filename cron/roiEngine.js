import cron from 'node-cron';
import mongoose from 'mongoose';
import Investment from '../models/Investment.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

/**
 * Daily ROI Accrual Engine
 * - Runs once per day at 01:00 UTC
 * - Updated: January 2026
 */
const startROIEngine = () => {
  // Use Environment Variable or fallback to your Workers URL
  const FRONTEND_URL = process.env.FRONTEND_URL || 'https://trustracapitalfx.managementcare2.workers.dev';

  cron.schedule('0 1 * * *', async () => {
    const startTime = Date.now();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    console.log(`[ROI Engine] Starting accrual at ${today.toISOString()}`);

    const session = await mongoose.startSession();

    try {
      session.startTransaction();

      // Find investments eligible for accrual TODAY
      const investments = await Investment.find({
        status: 'active',
        startDate: { $lte: today },
        endDate: { $gte: today },
        $or: [
          { lastAccrual: { $lt: today } },
          { lastAccrual: null }
        ]
      }).session(session);

      if (!investments.length) {
        console.log('[ROI Engine] No investments eligible for accrual today');
        await session.commitTransaction();
        return;
      }

      for (const inv of investments) {
        const principal = parseFloat(inv.amount.toString());
        const dailyRate = inv.dailyROI / 100;
        let dailyProfit = Number((principal * dailyRate).toFixed(8));
        const decimalProfit = mongoose.Types.Decimal128.fromString(dailyProfit.toString());

        // 1. Update user balances atomically
        await User.findByIdAndUpdate(
          inv.user,
          {
            $inc: {
              walletBalance: decimalProfit,
              accruedROI: decimalProfit,
              withdrawableROI: decimalProfit
            }
          },
          { session }
        );

        // 2. Update investment tracking
        await Investment.findByIdAndUpdate(
          inv._id,
          {
            $inc: { totalProfitEarned: decimalProfit },
            $set: { lastAccrual: today }
          },
          { session }
        );

        // 3. Create audit transaction with Frontend Redirect Link
        await Transaction.create(
          [{
            user: inv.user,
            type: 'profit_accrual',
            amount: decimalProfit,
            currency: 'USDT',
            status: 'completed',
            description: `Daily ROI - Investment #${inv._id}`,
            relatedId: inv._id,
            relatedModel: 'Investment',
            // Metadata for Frontend Dashboard access
            metadata: {
              viewUrl: `${FRONTEND_URL}/dashboard/transactions`,
              processedAt: new Date().toISOString()
            }
          }],
          { session }
        );

        // Note: If you have an Email/Notification service, 
        // you would pass FRONTEND_URL to your email template here.
      }

      await session.commitTransaction();
      console.log(`[ROI Engine] Completed in ${Date.now() - startTime}ms`);

    } catch (error) {
      if (session.inAtomicity()) await session.abortTransaction();
      console.error('[ROI Engine] CRITICAL ERROR:', error);
    } finally {
      session.endSession();
    }
  }, {
    scheduled: true,
    timezone: 'UTC'
  });

  console.log('[ROI Engine] Scheduled successfully.');
};

export default startROIEngine;
