// middleware/admin.js
export const requireAdmin = async (req, res, next) => {
  const user = await User.findById(req.userId);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  req.admin = user;
  next();
};

// routes/withdrawals.js (approve example)
router.patch('/:id/approve', [authenticate, requireAdmin], async (req, res) => {
  const withdrawal = await Withdrawal.findById(req.params.id);
  if (!withdrawal || withdrawal.status !== 'pending') {
    return res.status(400).json({ error: 'Invalid or non-pending withdrawal' });
  }

  withdrawal.status = 'approved';
  withdrawal.processedAt = new Date();
  // txid would be added after actual blockchain send
  await withdrawal.save();

  // Log the action
  await AdminLog.log(
    req.admin._id,
    'withdrawal_approve',
    withdrawal.user,
    {
      withdrawalId: withdrawal._id,
      amount: withdrawal.amount,
      address: withdrawal.address
    },
    req
  );

  res.json({ message: 'Withdrawal approved', withdrawal });
});
