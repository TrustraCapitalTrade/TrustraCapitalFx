// jobs/dailyProfit.js
const cron = require('node-cron');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

async function calculateDailyProfits() {
  console.log(`[${new Date().toISOString()}] Running daily profit calculation...`);

  try {
    const users = await User.find({ 'investments.0': { $exists: true } });

    if (users.length === 0) {
      console.log('No users with investments');
      return;
    }

    let totalProfitCredited = 0;
    let updatedUsers = 0;

    for (const user of users) {
      const now = new Date();
      const last = user.lastProfitUpdate || user.createdAt;
      const days = Math.floor((now - last) / 86400000);

      if (days <= 0) continue;

      let profit = 0;

      const dailyRoi = {
        Starter:   0.08 / 30,
        Pro:       0.15 / 30,
        Premium:   0.50 / 30,
        Elite:     0.80 / 30,
        VIP:       1.20 / 30,
        Diamond:   2.00 / 30,
        Platinum:  3.00 / 30,
        Legend:    5.00 / 30
      };

      for (const inv of user.investments) {
        const roi = dailyRoi[inv.plan] || 0;
        if (roi > 0) {
          profit += inv.amount * roi * days;
        }
      }

      if (profit > 0) {
        user.balance += profit;
        user.totalEstimatedProfit += profit;
        user.lastProfitUpdate = now;

        await user.save();

        await Transaction.create({
          user: user._id,
          type: 'profit',
          amount: profit,
          currency: 'USD',
          status: 'confirmed',
          description: `Daily profit: \[ {profit.toFixed(2)} (${days} day(s))`
        });

        totalProfitCredited += profit;
        updatedUsers++;
      }
    }

    console.log(
      `Daily profit complete. Updated ${updatedUsers} users. ` +
      `Total profit credited: \]{totalProfitCredited.toFixed(2)}`
    );
  } catch (err) {
    console.error('Daily profit job failed:', err);
  }
}

// Schedule: every day at 00:05 UTC
cron.schedule('5 0 * * *', calculateDailyProfits, { timezone: 'UTC' });

// Optional: run once on startup (catches missed days)
calculateDailyProfits();

module.exports = { calculateDailyProfits };
