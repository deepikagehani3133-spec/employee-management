const settingsRepo = require('../repositories/settingsRepository');
const AppError = require('../utils/AppError');

const DEFAULT_SETTINGS = {
  companyName: 'Employee Management',
  standardWorkMinutesPerDay: 480,
  halfDayThresholdMinutes: 240,
  weekendDays: [0, 6],
  defaultOtMultiplier: 1.5,
  defaultWeekendOtMultiplier: 2.0,
  defaultHolidayOtMultiplier: 2.0,
  defaultCurrency: 'INR',
  requireReasonOnLeave: true,
};

const getSettings = async () => {
  let doc = await settingsRepo.findDefault();
  if (!doc) {
    doc = await settingsRepo.createDefault(DEFAULT_SETTINGS);
  }
  return doc;
};

const updateSettings = async (payload = {}) => {
  const doc = await getSettings();

  if (payload.companyName !== undefined) {
    const trimmed = String(payload.companyName).trim();
    if (!trimmed) throw AppError.badRequest('companyName cannot be empty');
    doc.companyName = trimmed;
  }

  if (payload.standardWorkMinutesPerDay !== undefined) {
    const mins = Number(payload.standardWorkMinutesPerDay);
    if (Number.isNaN(mins) || mins < 60 || mins > 1440) {
      throw AppError.badRequest('standardWorkMinutesPerDay must be between 60 and 1440');
    }
    doc.standardWorkMinutesPerDay = mins;
  }

  if (payload.halfDayThresholdMinutes !== undefined) {
    const mins = Number(payload.halfDayThresholdMinutes);
    if (Number.isNaN(mins) || mins < 30 || mins > 720) {
      throw AppError.badRequest('halfDayThresholdMinutes must be between 30 and 720');
    }
    doc.halfDayThresholdMinutes = mins;
  }

  if (doc.halfDayThresholdMinutes >= doc.standardWorkMinutesPerDay) {
    throw AppError.badRequest('halfDayThresholdMinutes must be less than standardWorkMinutesPerDay');
  }

  if (payload.weekendDays !== undefined) {
    if (!Array.isArray(payload.weekendDays)) {
      throw AppError.badRequest('weekendDays must be an array of integers (0=Sun..6=Sat)');
    }
    const unique = [...new Set(payload.weekendDays.map(Number))];
    const invalid = unique.some((d) => !Number.isInteger(d) || d < 0 || d > 6);
    if (invalid) {
      throw AppError.badRequest('weekendDays values must be integers between 0 (Sun) and 6 (Sat)');
    }
    if (unique.length >= 7) {
      throw AppError.badRequest('At least one working day per week is required');
    }
    doc.weekendDays = unique.sort((a, b) => a - b);
  }

  for (const field of [
    'defaultOtMultiplier',
    'defaultWeekendOtMultiplier',
    'defaultHolidayOtMultiplier',
  ]) {
    if (payload[field] !== undefined) {
      const val = Number(payload[field]);
      if (Number.isNaN(val) || val < 1) {
        throw AppError.badRequest(`${field} must be at least 1`);
      }
      doc[field] = val;
    }
  }

  if (payload.defaultCurrency !== undefined) {
    const cur = String(payload.defaultCurrency).trim().toUpperCase();
    if (cur.length < 2 || cur.length > 10) {
      throw AppError.badRequest('defaultCurrency must be 2-10 characters');
    }
    doc.defaultCurrency = cur;
  }

  if (payload.requireReasonOnLeave !== undefined) {
    doc.requireReasonOnLeave = Boolean(payload.requireReasonOnLeave);
  }

  return doc.save();
};

module.exports = {
  DEFAULT_SETTINGS,
  getSettings,
  updateSettings,
};
