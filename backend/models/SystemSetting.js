const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      immutable: true,
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: [100, 'companyName must be at most 100 characters'],
      default: 'Employee Management',
    },
    standardWorkMinutesPerDay: {
      type: Number,
      default: 480, // 8 hours
      min: 60,
      max: 1440,
    },
    halfDayThresholdMinutes: {
      type: Number,
      default: 240, // 4 hours
      min: 30,
      max: 720,
    },
    weekendDays: {
      type: [Number],
      default: [0, 6], // 0 = Sunday, 6 = Saturday
    },
    defaultOtMultiplier: {
      type: Number,
      default: 1.5,
      min: 1,
    },
    defaultWeekendOtMultiplier: {
      type: Number,
      default: 2.0,
      min: 1,
    },
    defaultHolidayOtMultiplier: {
      type: Number,
      default: 2.0,
      min: 1,
    },
    defaultCurrency: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 10,
      default: 'INR',
    },
    requireReasonOnLeave: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);

module.exports = SystemSetting;
