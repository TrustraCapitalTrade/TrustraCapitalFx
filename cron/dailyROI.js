// services/roiEngine.js  (or wherever you keep scheduled tasks)
import cron from 'node-cron';
import mongoose from 'mongoose';
import Investment from '../models/Investment.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';

const ROI_ENGINE_CRON = '0 1 * * *'; // 01:00 UTC every day (safer than midnight)

export const startROIEngine = () => {
  console.log(`[ROI Engine] Scheduled with cron: ${ROI_ENGINE_CRON}`);

  cron.schedule(ROI_ENGINE_CRON, async () => {
    const startTime = Date.now();
    console.log(`[ROI Engine] Starting accrual job at ${new Date().toISOString()}`);

    const session = await mongoose.startSession();

    try {
      session.startTransaction();

      // 1. Find all investments that should accrue today
      const today = new Date();
      today.setHours(0, 0, 0, 0); // normalize to start of day

      const investments = await Investment.find({
        status: 'active',
        startDate: { $lte: today },
        endDate: { $gte: today },
      })
        .lean() // faster read-only query
        .session(session);

      if (!investments.length) {
        console.log('[ROI Engine] No investments eligible for accrual today');
        await session.commitTransaction();
        return;
      }

      console.log(`[ROI Engine] Processing ${investments.length} investments`);

      for (const inv of investments) {
        const principal = parseFloat(inv.amount.toString());
        const dailyRate = inv.dailyROI / 100; // assuming dailyROI is percentage (e.g. 2.5 → 0.025)

        // Calculate today's profit (simple interest version)
        let dailyProfit = principal * dailyRate;

        // Optional: compounding (if you want profit on previous profit)
        // dailyProfit = (principal + parseFloat(inv.totalProfitEarned.toString())) * dailyRate;

        dailyProfit = Number(dailyProfit.toFixed(8));

        // 2. Atomic updates in bulk if possible, but per investment for safety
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

        // 3. Update investment profit tracking
        await Investment.findByIdAndUpdate(
          inv._id,
          {
            $inc: {
              totalProfitEarned: mongoose.Types.Decimal128.fromString(dailyProfit.toFixed(8))
            },
            lastAccrual: today
          },
          { session }
        );

        // 4. Create transaction record
        await Transaction.create([{
          user: inv.user,
          type: 'profit_accrual',
          amount: mongoose.Types.Decimal128.fromString(dailyProfit.toFixed(8)),
          currency: 'USDT',
          status: 'completed',
          description: `Daily profit accrual - Investment #${inv._id}`,
          relatedId: inv._id,
          relatedModel: 'Investment'
        }], { session });
      }

      // 5. Mark matured investments as completed (separate pass - safer)
      await Investment.updateMany(
        {
          status: 'active',
          endDate: { $lte: today }
        },
        {
          $set: { status: 'completed' },
          $inc: { lastAccrual: 0 } // optional
        },
        { session }
      );

      await session.commitTransaction();

      const duration = Date.now() - startTime;
      console.log(`[ROI Engine] Completed successfully in ${duration}ms - ${investments.length} accruals`);

    } catch (error) {
      await session.abortTransaction();
      console.error('[ROI Engine] CRITICAL FAILURE during accrual:', error);
      // Optional: alert admins (email/slack/discord/webhook)
    } finally {
      session.endSession();
    }
  }, {
    scheduled: true,
    timezone: 'UTC'
  });
};
