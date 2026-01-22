// controllers/dashboardController.js
import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import Investment from '../models/Investment.js';
import User from '../models/User.js';

export const getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    // ── 1. Wallet balance (from transactions)
    const walletPipeline = [
      { $match: { user: userId } },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $cond: [
                { $in: ['$type', ['deposit', 'profit_accrual', 'referral_bonus', 'bonus', 'refund']] },
                { $toDouble: '$amount' },
                { $cond: [{ $in: ['$type', ['withdrawal', 'investment', 'fee']] }, { $multiply: [{ $toDouble: '$amount' }, -1] }, 0] }
              ]
            }
          }
        }
      }
    ];

    const [walletResult] = await Transaction.aggregate(walletPipeline);

    const walletBalance = walletResult?.total || 0;

    // ── 2. Locked principal (sum of active investments)
    const activeInvestments = await Investment.aggregate([
      {
        $match: {
          user: userId,
          status: 'active',
          endDate: { $gte: new Date() }
        }
      },
      {
        $group: {
          _id: null,
          lockedPrincipal: { $sum: { $toDouble: '$amount' } }
        }
      }
    ]);

    const lockedPrincipal = activeInvestments[0]?.lockedPrincipal || 0;

    // ── 3. Accrued ROI (total profit earned so far - across all investments)
    const accruedPipeline = [
      { $match: { user: userId, type: 'profit_accrual' } },
      {
        $group: {
          _id: null,
          accruedROI: { $sum: { $toDouble: '$amount' } }
        }
      }
    ];

    const [accruedResult] = await Transaction.aggregate(accruedPipeline);
    const accruedROI = accruedResult?.accruedROI || 0;

    // ── 4. Withdrawable ROI (usually = accruedROI, unless there are lock-up rules)
    // Modify this logic based on your business rules
    const withdrawableROI = accruedROI; // simplest version
    // Alternative example:
    // const withdrawableROI = accruedROI * 0.8; // 80% withdrawable, 20% locked

    // ── Final response
    const dashboard = {
      walletBalance: Number(walletBalance.toFixed(8)),
      lockedPrincipal: Number(lockedPrincipal.toFixed(8)),
      accruedROI: Number(accruedROI.toFixed(8)),
      withdrawableROI: Number(withdrawableROI.toFixed(8)),
      totalNetLiquidity: Number((walletBalance + lockedPrincipal + withdrawableROI).toFixed(8)),
      
      // Optional useful extras
      activeInvestmentsCount: await Investment.countDocuments({
        user: userId,
        status: 'active'
      }),
      pendingWithdrawals: await Transaction.countDocuments({
        user: userId,
        type: 'withdrawal',
        status: 'pending'
      }),
      lastTransaction: await Transaction.findOne({ user: userId })
        .sort({ createdAt: -1 })
        .select('type amount description createdAt')
        .lean()
    };

    res.json({
      success: true,
      data: dashboard
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load dashboard data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
