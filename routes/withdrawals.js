// routes/withdrawals.js
import express from 'express';
const router = express.Router();
import Withdrawal from '../models/Withdrawal.js';
import User from '../models/User.js';
import auth from '../middleware/auth.js'; // your JWT middleware

// User requests withdrawal
router.post('/', auth, async (req, res) => {
  const { amount, address } = req.body;

  if (!amount || amount <= 0 || !address) {
    return res.status(400).json({ error: 'Invalid request' });
  }

  const user = await User.findById(req.user.id);
  if (user.balance < amount) {
    return res.status(400).json({ error: 'Insufficient balance' });
  }

  const withdrawal = new Withdrawal({
    user: req.user.id,
    amount,
    address
  });

  await withdrawal.save();

  // Optional: deduct balance immediately or wait for approval
  // user.balance -= amount;
  // await user.save();

  res.status(201).json({ message: 'Withdrawal request submitted', id: withdrawal._id });
});

// Admin: list pending withdrawals
router.get('/pending', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

  const withdrawals = await Withdrawal.find({ status: 'pending' })
    .populate('user', 'email')
    .sort({ createdAt: -1 });

  res.json(withdrawals);
});

// Admin: approve / reject
router.patch('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

  const { status, txid, rejectedReason } = req.body;
  const withdrawal = await Withdrawal.findById(req.params.id);

  if (!withdrawal) return res.status(404).json({ error: 'Not found' });
  if (withdrawal.status !== 'pending') return res.status(400).json({ error: 'Not pending' });

  withdrawal.status = status;
  if (status === 'processed') withdrawal.txid = txid;
  if (status === 'rejected') withdrawal.rejectedReason = rejectedReason;
  withdrawal.processedAt = new Date();

  await withdrawal.save();

  // If approved and you deducted on request → no need to change balance
  // If you deduct here → update user balance

  res.json({ message: `Withdrawal ${status}`, withdrawal });
});

export default router;
