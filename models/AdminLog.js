// models/AdminLog.js
import mongoose from 'mongoose';

const adminLogSchema = new mongoose.Schema({
  admin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  action: {
    type: String,
    required: true,
    enum: [
      'user_create',
      'user_suspend',
      'user_ban',
      'user_unsuspend',
      'withdrawal_approve',
      'withdrawal_reject',
      'deposit_confirm',
      'deposit_reject',
      'balance_adjust',
      'plan_create',
      'plan_update',
      'system_config',
      'other'
    ]
  },
  targetUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,          // not every action targets a specific user
    index: true
  },
  details: {
    type: mongoose.Schema.Types.Mixed,  // more flexible than plain Object
    default: {}
  },
  ip: {
    type: String,
    trim: true
  },
  userAgent: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Compound index for fast admin audit trails
adminLogSchema.index({ admin: 1, createdAt: -1 });
adminLogSchema.index({ action: 1, createdAt: -1 });
adminLogSchema.index({ targetUser: 1, createdAt: -1 });

// Optional: helper static method to log action
adminLogSchema.statics.log = async function (adminId, action, targetUserId = null, details = {}, req = null) {
  const logEntry = {
    admin: adminId,
    action,
    targetUser: targetUserId,
    details
  };

  if (req) {
    logEntry.ip = req.ip || req.connection.remoteAddress;
    logEntry.userAgent = req.get('user-agent');
  }

  return this.create(logEntry);
};

export default mongoose.model('AdminLog', adminLogSchema);
