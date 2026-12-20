const mongoose = require('mongoose');

const payrollItemSchema = new mongoose.Schema(
  {
    payrollRun: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PayrollRun',
      required: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    month: {
      type: String,
      required: true,
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be in YYYY-MM format'],
    },
    currency: {
      type: String,
      default: 'INR',
    },
    workingDaysInMonth: { type: Number, default: 0 },
    presentDays: { type: Number, default: 0 },
    halfDays: { type: Number, default: 0 },
    leaveDays: { type: Number, default: 0 },
    unpaidLeaveDays: { type: Number, default: 0 },
    holidayDays: { type: Number, default: 0 },
    payableDays: { type: Number, default: 0 },
    regularHours: { type: Number, default: 0 },
    weekdayOtHours: { type: Number, default: 0 },
    weekendOtHours: { type: Number, default: 0 },
    holidayOtHours: { type: Number, default: 0 },
    monthlySalary: { type: Number, default: 0 },
    hourlyRate: { type: Number, default: 0 },
    otMultiplier: { type: Number, default: 1.5 },
    weekendOtMultiplier: { type: Number, default: 2.0 },
    basePay: { type: Number, default: 0 },
    otPay: { type: Number, default: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    grossPay: { type: Number, default: 0 },
    netPay: { type: Number, default: 0 },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'notes must be at most 500 characters'],
      default: '',
    },
    attendanceIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Attendance',
      default: [],
    },
    overtimeIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Overtime',
      default: [],
    },
  },
  { timestamps: true }
);

payrollItemSchema.index({ payrollRun: 1, employee: 1 }, { unique: true });
payrollItemSchema.index({ user: 1, month: -1 });

const PayrollItem = mongoose.model('PayrollItem', payrollItemSchema);

module.exports = PayrollItem;
