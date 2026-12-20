const mongoose = require('mongoose');

const leaveBalanceAdjustmentSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    leaveTypeCode: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    action: {
      type: String,
      enum: ['add', 'deduct', 'set', 'grant-quota', 'leave-approved', 'leave-cancelled', 'init'],
      required: true,
    },
    delta: {
      type: Number,
      required: true,
    },
    previousBalance: {
      type: Number,
      required: true,
    },
    newBalance: {
      type: Number,
      required: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: [500, 'reason must be at most 500 characters'],
    },
    adjustedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    leave: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Leave',
      default: null,
    },
  },
  { timestamps: true }
);

leaveBalanceAdjustmentSchema.index({ employee: 1, createdAt: -1 });
leaveBalanceAdjustmentSchema.index({ leaveTypeCode: 1 });

const LeaveBalanceAdjustment = mongoose.model('LeaveBalanceAdjustment', leaveBalanceAdjustmentSchema);

module.exports = LeaveBalanceAdjustment;
