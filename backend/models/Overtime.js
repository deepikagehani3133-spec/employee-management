const mongoose = require('mongoose');

const overtimeSchema = new mongoose.Schema(
  {
    attendance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Attendance',
      required: true,
      unique: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD format'],
    },
    month: {
      type: String,
      required: true,
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be in YYYY-MM format'],
    },
    isWeekend: {
      type: Boolean,
      default: false,
    },
    isHoliday: {
      type: Boolean,
      default: false,
    },
    overtimeMinutes: {
      type: Number,
      required: true,
      min: 1,
    },
    overtimeHours: {
      type: Number,
      required: true,
      min: 0,
    },
    rateMultiplier: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: [500, 'reviewNote must be at most 500 characters'],
      default: '',
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    payrollRun: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PayrollRun',
      default: null,
    },
  },
  { timestamps: true }
);

overtimeSchema.index({ month: 1, status: 1 });
overtimeSchema.index({ employee: 1, month: 1 });

const Overtime = mongoose.model('Overtime', overtimeSchema);

module.exports = Overtime;
