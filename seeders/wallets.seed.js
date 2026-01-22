// backend/seeders/wallets.seed.js
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Wallet from '../models/Wallet.js';
import connectDB from '../config/db.js';

dotenv.config();

const seedWallets = async () => {
  try {
    await connectDB();

    // Clear existing wallets (optional - comment out if you don't want to reset)
    await Wallet.deleteMany({});

    const wallets = [
      {
        coinName: 'Bitcoin',
        symbol: 'BTC',
        address: 'bc1qj4epwlwdzxsst0xeevulxxazcxx5fs64eapxvq',
        network: 'BTC',
        qrCodeUrl: null, // ← you can add real QR later
        isActive: true,
        minDeposit: mongoose.Types.Decimal128.fromString('0.0001'),
        memoTagRequired: false
      },
      // Add more coins when you have them
      // {
      //   coinName: 'Tether',
      //   symbol: 'USDT',
      //   address: '0xYourERC20AddressHere',
      //   network: 'ERC20',
      //   qrCodeUrl: 'https://...',
      //   minDeposit: mongoose.Types.Decimal128.fromString('10'),
      //   memoTagRequired: false
      // }
    ];

    await Wallet.insertMany(wallets);
    console.log(`Successfully seeded ${wallets.length} wallet addresses`);

    process.exit(0);
  } catch (error) {
    console.error('Wallet seeding failed:', error);
    process.exit(1);
  }
};

seedWallets();
