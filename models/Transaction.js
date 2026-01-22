// models/Transaction.js   (or directly in server.js)

const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['deposit', 'withdrawal', 'investment', 'payout', 'fee'],
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  currency: {
    type: String,
    enum: ['USD', 'BTC'],
    default: 'USD',
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'failed', 'cancelled'],
    default: 'pending',
  },
  txHash: {           // BTC transaction hash (important for deposits)
    type: String,
    sparse: true,
  },
  btcAddress: {       // deposit address used
    type: String,
    sparse: true,
  },
  plan: {             // if investment
    type: String,
  },
  description: String,
  createdAt: {
    type: Date,
    default: Date.now,
  },
  confirmedAt: Date,
  metadata: mongoose.Schema.Types.Mixed,   // for future extra data
});

const Transaction = mongoose.model('Transaction', transactionSchema);
