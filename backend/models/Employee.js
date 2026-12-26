const mongoose = require('mongoose');

// Phase 2: harden the schema — required fields, trim/lowercase, email format,
// unique index, and timestamps. Phase 1 left this loose; request validation
// lives in `validators/employeeValidator.js`.
const employeeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [2, 'name must be at least 2 characters'],
      maxlength: [100, 'name must be at most 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, 'email is not a valid email address'],
    },
    position: {
      type: String,
      required: [true, 'position is required'],
      trim: true,
      minlength: [2, 'position must be at least 2 characters'],
      maxlength: [100, 'position must be at most 100 characters'],
    },
    leaveBalances: {
      type: Map,
      of: Number,
      default: () => new Map(),
    },
    compensation: {
      monthlySalary: { type: Number, default: 0, min: 0 },
      hourlyRate: { type: Number, default: 0, min: 0 },
      otMultiplier: { type: Number, default: 1.5, min: 1 },
      weekendOtMultiplier: { type: Number, default: 2.0, min: 1 },
      currency: { type: String, default: 'INR', trim: true, uppercase: true, maxlength: 10 },
    },
    employmentStatus: {
      type: String,
      enum: ['onboarding', 'active', 'notice_period', 'offboarded'],
      default: 'active',
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    lastWorkingDate: {
      type: Date,
      default: null,
    },
    exitReason: {
      type: String,
      trim: true,
      maxlength: [500, 'exitReason must be at most 500 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

const Employee = mongoose.model('Employee', employeeSchema);

module.exports = Employee;
