// controllers/walletController.js
import Wallet from '../models/Wallet.js';

export const getActiveDepositWallets = async (req, res) => {
  try {
    const wallets = await Wallet.find({ isActive: true })
      .select('coinName symbol network address qrCodeUrl minDeposit memoTagRequired')
      .sort({ symbol: 1 })
      .lean();

    res.json({
      success: true,
      data: wallets
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch deposit addresses'
    });
  }
};
