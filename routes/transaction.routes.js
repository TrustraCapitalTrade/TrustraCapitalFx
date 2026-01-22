router.post("/withdraw", protect, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { amount, walletAddress, network } = req.body;

      // 1. Validate input
      const withdrawAmount = Number(amount);
      if (isNaN(withdrawAmount) || withdrawAmount <= 0 || !Number.isFinite(withdrawAmount)) {
        throw new Error("Amount must be a positive number");
      }

      if (!walletAddress?.trim()) {
        throw new Error("Wallet address is required");
      }

      if (!network?.trim()) {
        throw new Error("Network is required (e.g. ERC20, TRC20, BTC)");
      }

      // 2. Atomic check + deduction (prevents race conditions)
      const user = await User.findOneAndUpdate(
        {
          _id: req.user.id,
          balance: { $gte: withdrawAmount }
        },
        {
          $inc: {
            balance: mongoose.Types.Decimal128.fromString(
              (-withdrawAmount).toFixed(8)
            )
          }
        },
        { new: true, session }
      );

      if (!user) {
        throw new Error("Insufficient balance");
      }

      // 3. Create pending withdrawal record
      const withdrawal = await Withdrawal.create([{
        userId: user._id,
        amount: mongoose.Types.Decimal128.fromString(withdrawAmount.toFixed(8)),
        walletAddress: walletAddress.trim(),
        network: network.trim().toUpperCase(),
        status: "pending",
        requestedAt: new Date(),
        reference: `WD-${Date.now()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`
      }], { session });

      // Optional: Create audit transaction
      await Transaction.create([{
        userId: user._id,
        type: "withdrawal",
        amount: mongoose.Types.Decimal128.fromString(withdrawAmount.toFixed(8)),
        currency: "USDT", // ← adjust if multi-currency
        status: "pending",
        description: "Withdrawal request submitted",
        relatedId: withdrawal[0]._id,
        relatedModel: "Withdrawal"
      }], { session });
    });

    // Get updated balance for response
    const updatedUser = await User.findById(req.user.id).select('balance');

    res.status(201).json({
      success: true,
      message: "Withdrawal request submitted successfully (pending admin approval)",
      newBalance: parseFloat(updatedUser.balance.toString()),
      requestedAmount: Number(req.body.amount)
    });

  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to process withdrawal request"
    });
  } finally {
    session.endSession();
  }
});
