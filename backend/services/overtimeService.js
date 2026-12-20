const overtimeRepo = require('../repositories/overtimeRepository');
const employeeRepo = require('../repositories/employeeRepository');
const settingsService = require('./settingsService');
const AppError = require('../utils/AppError');

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const VALID_STATUSES = ['pending', 'approved', 'rejected'];

const round2 = (num) => Math.round(num * 100) / 100;

const assertValidMonth = (month) => {
  if (month !== undefined && month !== '' && !MONTH_REGEX.test(month)) {
    throw AppError.badRequest('month must be in YYYY-MM format');
  }
};

const syncFromAttendance = async (attendanceRecord) => {
  const existing = await overtimeRepo.findByAttendance(attendanceRecord._id);

  if (existing && existing.isLocked) {
    throw AppError.badRequest('Overtime record is locked for payroll and cannot be modified');
  }

  const shouldHaveOt =
    attendanceRecord.verificationStatus === 'verified' && attendanceRecord.overtimeMinutes > 0;

  if (!shouldHaveOt) {
    if (existing) {
      await overtimeRepo.deleteByAttendance(attendanceRecord._id);
    }
    return null;
  }

  const [employee, settings] = await Promise.all([
    employeeRepo.findById(attendanceRecord.employee),
    settingsService.getSettings(),
  ]);
  const weekdayMultiplier = employee?.compensation?.otMultiplier ?? settings.defaultOtMultiplier ?? 1.5;
  const weekendMultiplier = employee?.compensation?.weekendOtMultiplier ?? settings.defaultWeekendOtMultiplier ?? 2.0;
  const holidayMultiplier = settings.defaultHolidayOtMultiplier ?? 2.0;
  const isHol = Boolean(attendanceRecord.isHoliday);
  const rateMultiplier = isHol
    ? holidayMultiplier
    : attendanceRecord.isWeekend
      ? weekendMultiplier
      : weekdayMultiplier;
  const overtimeHours = round2(attendanceRecord.overtimeMinutes / 60);
  const month = attendanceRecord.date.slice(0, 7);

  if (existing) {
    existing.date = attendanceRecord.date;
    existing.month = month;
    existing.isWeekend = attendanceRecord.isWeekend;
    existing.isHoliday = isHol;
    existing.overtimeMinutes = attendanceRecord.overtimeMinutes;
    existing.overtimeHours = overtimeHours;
    existing.rateMultiplier = rateMultiplier;
    existing.status = 'pending';
    existing.reviewedBy = null;
    existing.reviewedAt = null;
    existing.reviewNote = '';
    return existing.save();
  }

  return overtimeRepo.create({
    attendance: attendanceRecord._id,
    employee: attendanceRecord.employee,
    user: attendanceRecord.user,
    date: attendanceRecord.date,
    month,
    isWeekend: attendanceRecord.isWeekend,
    isHoliday: isHol,
    overtimeMinutes: attendanceRecord.overtimeMinutes,
    overtimeHours,
    rateMultiplier,
    status: 'pending',
  });
};

const getMyOvertime = async (userId, month) => {
  assertValidMonth(month);
  const records = await overtimeRepo.findByUserId(userId, month || undefined);

  const summary = {
    totalMinutes: 0,
    pendingHours: 0,
    approvedHours: 0,
    rejectedHours: 0,
    weekdayApprovedHours: 0,
    weekendApprovedHours: 0,
  };

  for (const rec of records) {
    summary.totalMinutes += rec.overtimeMinutes;
    if (rec.status === 'pending') {
      summary.pendingHours += rec.overtimeHours;
    } else if (rec.status === 'approved') {
      summary.approvedHours += rec.overtimeHours;
      if (rec.isWeekend) summary.weekendApprovedHours += rec.overtimeHours;
      else summary.weekdayApprovedHours += rec.overtimeHours;
    } else if (rec.status === 'rejected') {
      summary.rejectedHours += rec.overtimeHours;
    }
  }

  summary.pendingHours = round2(summary.pendingHours);
  summary.approvedHours = round2(summary.approvedHours);
  summary.rejectedHours = round2(summary.rejectedHours);
  summary.weekdayApprovedHours = round2(summary.weekdayApprovedHours);
  summary.weekendApprovedHours = round2(summary.weekendApprovedHours);

  return { records, summary };
};

const listOvertime = async ({ month, status, employeeId } = {}) => {
  assertValidMonth(month);
  if (status && !VALID_STATUSES.includes(status)) {
    throw AppError.badRequest(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }
  return overtimeRepo.findAll({ month, status, employeeId });
};

const updateOvertimeStatus = async (hrUserId, overtimeId, { status, reviewNote } = {}) => {
  if (!['approved', 'rejected'].includes(status)) {
    throw AppError.badRequest('status must be approved or rejected');
  }

  const record = await overtimeRepo.findById(overtimeId);
  if (!record) {
    throw AppError.notFound('Overtime record not found');
  }
  if (record.isLocked) {
    throw AppError.badRequest('Overtime record is locked for payroll and cannot be modified');
  }

  record.status = status;
  record.reviewedBy = hrUserId;
  record.reviewedAt = new Date();
  record.reviewNote = typeof reviewNote === 'string' ? reviewNote.trim() : '';

  await record.save();
  return overtimeRepo.findByIdPopulated(record._id);
};

module.exports = {
  syncFromAttendance,
  getMyOvertime,
  listOvertime,
  updateOvertimeStatus,
};
