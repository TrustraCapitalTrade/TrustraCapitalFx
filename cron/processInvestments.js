import mongoose from 'mongoose';
import Investment from '../models/Investment.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

/**
 * Process matured investments with atomicity and audit trail (2026 standards)
 * - Uses Mongoose transactions for full atomicity
 * - Safe Decimal128 handling
 * - Frontend deep-link for audit/user experience
 * - Structured logging + error context
 */
export async function processInvestments() {
  const FRONTEND_URL = process.env.FRONTEND_URL || 'https://trustracapitalfx.managementcare2.workers.dev';
  const startTime = Date.now();
  const now = new Date();

  console.log(`[MaturityProcessor] Starting at ${now.toISOString()}`);

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // Fetch only necessary fields + lean for performance
    const matured = await Investment.find(
      {
        status: 'active',
        endDate: { $lte: now },
        maturityProcessedAt: null
      },
      {
        user: 1,
        amount: 1,
        totalProfitEarned: 1,
        _id: 1
      }
    )
      .lean() // faster, plain JS objects
      .session(session);

    if (!matured.length) {
      await session.commitTransaction();
      console.log('[MaturityProcessor] No matured investments found.');
      return { processed: 0, durationMs: Date.now() - startTime };
    }

    console.log(`[MaturityProcessor] Processing ${matured.length} matured investments`);

    for (const inv of matured) {
      const principal = Number(inv.amount.toString());
      const profit = inv.totalProfitEarned ? Number(inv.totalProfitEarned.toString()) : 0;
      const totalReturn = Number((principal + profit).toFixed(8));

      // 1. Atomic user balance update
      const updatedUser = await User.findByIdAndUpdate(
        inv.user,
        {
          $inc: {
            walletBalance: mongoose.Types.Decimal128.fromString(totalReturn.toString()),
            lockedPrincipal: mongoose.Types.Decimal128.fromString((-principal).toString()),
            accruedROI: mongoose.Types.Decimal128.fromString(profit.toString()),
            withdrawableROI: mongoose.Types.Decimal128.fromString(profit.toString())
          }
        },
        { session, new: true, runValidators: true }
      );

      if (!updatedUser) {
        console.warn(`[MaturityProcessor] User not found: ${inv.user} for investment ${inv._id}`);
        continue; // skip this one, continue others
      }

      // 2. Mark investment as processed
      await Investment.findByIdAndUpdate(
        inv._id,
        {
          $set: {
            status: 'completed',
            maturityProcessedAt: now
          }
        },
        { session }
      );

      // 3. Audit trail transaction with frontend deep link
      await Transaction.create(
        [{
          user: inv.user,
          type: 'maturity_return',
          amount: mongoose.Types.Decimal128.fromString(totalReturn.toString()),
          currency: 'USDT',
          status: 'completed',
          description: `Maturity payout - Investment #${inv._id}`,
          relatedId: inv._id,
          relatedModel: 'Investment',
          metadata: {
            viewUrl: `${FRONTEND_URL}/investments/${inv._id}/details`, // ← improved deep link
            platform: 'TrustraCapitalFx',
            processedAt: now.toISOString(),
            principalUsd: principal,
            profitUsd: profit
          }
        }],
        { session }
      );
    }

    await session.commitTransaction();

    const durationMs = Date.now() - startTime;
    console.log(`[MaturityProcessor] Completed: ${matured.length} investments in ${durationMs}ms`);

    return { processed: matured.length, durationMs };

  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('[MaturityProcessor] CRITICAL FAILURE', {
      error: error.message,
      stack: error.stack,
      durationMs: Date.now() - startTime
    });

    // Optional: send to error monitoring (Sentry, Datadog, etc.)
    // await sendErrorAlert(error, { context: 'maturity-processor' });

    return {
      processed: 0,
      durationMs: Date.now() - startTime,
      error: error.message
    };
  } finally {
    session.endSession();
  }
}
