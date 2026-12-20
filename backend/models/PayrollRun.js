const mongoose = require('mongoose');

const payrollRunSchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: true,
      unique: true,
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be in YYYY-MM format'],
    },
    status: {
      type: String,
      enum: ['draft', 'finalized'],
      default: 'draft',
    },
    totalEmployees: {
      type: Number,
      default: 0,
    },
    totalRegularHours: {
      type: Number,
      default: 0,
    },
    totalOtHours: {
      type: Number,
      default: 0,
    },
    totalGrossPay: {
      type: Number,
      default: 0,
    },
    totalDeductions: {
      type: Number,
      default: 0,
    },
    totalNetPay: {
      type: Number,
      default: 0,
    },
    warnings: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    finalizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    finalizedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const PayrollRun = mongoose.model('PayrollRun', payrollRunSchema);

module.exports = PayrollRun;
