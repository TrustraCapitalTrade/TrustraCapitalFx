// routes/admin/stats.routes.js
import express from "express";
import auth from "../middleware/auth.middleware.js";
import admin from "../middleware/admin.middleware.js";
import User from "../models/User.js";
import Deposit from "../models/Deposit.js";
import Investment from "../models/Investment.js";
import Withdrawal from "../models/Withdrawal.js";

const router = express.Router();

/**
 * @route   GET /api/admin/stats
 * @desc    Get key admin dashboard statistics
 * @access  Private (Admin only)
 */
router.get("/", auth, admin, async (req, res) => {
  try {
    // ── 1. Total registered users ────────────────────────────────
    const totalUsers = await User.countDocuments();

    // ── 2. Total approved deposits (by currency) ──────────────────
    const depositsAgg = await Deposit.aggregate([
      { $match: { status: "approved" } }, // ← most common status name
      {
        $group: {
          _id: "$currency",
          totalAmount: { $sum: { $toDouble: "$amount" } }
        }
      },
      {
        $project: {
          currency: "$_id",
          totalAmount: 1,
          _id: 0
        }
      }
    ]);

    // Convert to nice object { USDT: 12345.67, BTC: 8.54321, ... }
    const totalDeposits = depositsAgg.reduce((acc, curr) => {
      acc[curr.currency] = curr.totalAmount;
      return acc;
    }, {});

    // ── 3. Total active investments & locked capital ─────────────
    const investmentsAgg = await Investment.aggregate([
      { $match: { status: "active" } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalLocked: { $sum: { $toDouble: "$amount" } }
        }
      }
    ]);

    const activeInvestments = investmentsAgg[0]?.count || 0;
    const totalLockedCapital = investmentsAgg[0]?.totalLocked || 0;

    // ── 4. Pending withdrawals (count + total requested) ─────────
    const withdrawalsAgg = await Withdrawal.aggregate([
      { $match: { status: "pending" } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalRequested: { $sum: { $toDouble: "$amount" } }
        }
      }
    ]);

    const pendingWithdrawals = {
      count: withdrawalsAgg[0]?.count || 0,
      totalRequested: withdrawalsAgg[0]?.totalRequested || 0
    };

    // ── Final response ────────────────────────────────────────────
    res.json({
      success: true,
      data: {
        totalUsers,
        totalDeposits,          // object by currency
        activeInvestments,
        totalLockedCapital,
        pendingWithdrawals,
        // Optional useful extras:
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || "development"
      }
    });
  } catch (err) {
    console.error("[Admin Stats Error]:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch admin statistics",
      error: process.env.NODE_ENV === "development" ? err.message : undefined
    });
  }
});

export default router;
