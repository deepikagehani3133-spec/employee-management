const mongoose = require('mongoose');

const leaveTypeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'code is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z][a-z0-9_-]{1,31}$/, 'code must be 2-32 lowercase letters, numbers, hyphens, or underscores'],
    },
    label: {
      type: String,
      required: [true, 'label is required'],
      trim: true,
      maxlength: [60, 'label must be at most 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [250, 'description must be at most 250 characters'],
      default: '',
    },
    color: {
      type: String,
      enum: ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark'],
      default: 'primary',
    },
    defaultAnnualQuota: {
      type: Number,
      default: 0,
      min: 0,
    },
    isPaid: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    allowCarryForward: {
      type: Boolean,
      default: false,
    },
    maxDaysPerRequest: {
      type: Number,
      default: 0, // 0 = unlimited
      min: 0,
    },
  },
  { timestamps: true }
);

const LeaveType = mongoose.model('LeaveType', leaveTypeSchema);

module.exports = LeaveType;
