const attendanceRepo = require('../repositories/attendanceRepository');
const employeeRepo = require('../repositories/employeeRepository');
const userRepo = require('../repositories/userRepository');
const leaveRepo = require('../repositories/leaveRepository');
const settingsService = require('./settingsService');
const holidayService = require('./holidayService');
const overtimeService = require('./overtimeService');
const AppError = require('../utils/AppError');

const VALID_STATUSES = ['present', 'half-day', 'absent', 'on-leave', 'weekend', 'holiday'];
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const formatDateKey = (date = new Date()) => new Date(date).toISOString().slice(0, 10);

const validateDateKey = (value) => {
  if (!value) return formatDateKey(new Date());
  if (typeof value !== 'string' || !DATE_KEY_REGEX.test(value)) {
    throw AppError.badRequest('date must be in YYYY-MM-DD format');
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw AppError.badRequest(`Invalid calendar date: ${value}`);
  }
  return value;
};

const parseMonthRange = (month) => {
  const monthKey = month || formatDateKey(new Date()).slice(0, 7);
  if (typeof monthKey !== 'string' || !MONTH_REGEX.test(monthKey)) {
    throw AppError.badRequest('month must be in YYYY-MM format');
  }
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const startDate = new Date(Date.UTC(year, monthIndex, 1));
  const endDate = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
  return { month: monthKey, startDate, endDate, daysInMonth: endDate.getUTCDate() };
};

const isWeekendDateKey = (dateKey, weekendDays = [0, 6]) => {
  const day = new Date(`${dateKey}T00:00:00.000Z`).getUTCDay();
  return weekendDays.includes(day);
};

const parseOptionalDate = (value, label) => {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw AppError.badRequest(`Invalid ${label}`);
  }
  return d;
};

const computeHours = (checkIn, checkOut, isWeekend, isHoliday = false, regularLimitMinutes = 480) => {
  if (!checkIn || !checkOut) {
    return { workedMinutes: 0, regularMinutes: 0, overtimeMinutes: 0 };
  }
  const diffMs = checkOut.getTime() - checkIn.getTime();
  if (diffMs < 0) {
    throw AppError.badRequest('checkOut must be on or after checkIn');
  }
  const workedMinutes = Math.floor(diffMs / 60000);
  if (isWeekend || isHoliday) {
    return { workedMinutes, regularMinutes: 0, overtimeMinutes: workedMinutes };
  }
  const regularMinutes = Math.min(workedMinutes, regularLimitMinutes);
  const overtimeMinutes = Math.max(0, workedMinutes - regularLimitMinutes);
  return { workedMinutes, regularMinutes, overtimeMinutes };
};

const deriveStatus = (workedMinutes, isWeekend, isHoliday, explicitStatus, halfDayThresholdMinutes = 240) => {
  if (explicitStatus) return explicitStatus;
  if (isHoliday) return 'holiday';
  if (isWeekend) return 'weekend';
  if (workedMinutes > 0 && workedMinutes < halfDayThresholdMinutes) return 'half-day';
  return 'present';
};

const resolveEmployeeForUser = async (userId) => {
  const user = await userRepo.findById(userId);
  if (!user) throw AppError.unauthorized('User not found');
  const employee = await employeeRepo.findByEmail(user.email);
  return { user, employee };
};

const getApprovedLeaveDateMap = async (employeeId, startDate, endDate) => {
  const leaves = await leaveRepo.findApprovedByEmployeeAndDateRange(employeeId, startDate, endDate);
  const dateMap = new Map();
  for (const leave of leaves) {
    const start = new Date(Date.UTC(
      leave.startDate.getUTCFullYear(),
      leave.startDate.getUTCMonth(),
      leave.startDate.getUTCDate()
    ));
    const end = new Date(Date.UTC(
      leave.endDate.getUTCFullYear(),
      leave.endDate.getUTCMonth(),
      leave.endDate.getUTCDate()
    ));
    const cursor = new Date(Math.max(start.getTime(), startDate.getTime()));
    const limit = Math.min(end.getTime(), endDate.getTime());
    while (cursor.getTime() <= limit) {
      const key = formatDateKey(cursor);
      if (!dateMap.has(key)) dateMap.set(key, leave);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return dateMap;
};

const checkIn = async (userId, { date, notes } = {}) => {
  const { employee } = await resolveEmployeeForUser(userId);
  if (!employee) throw AppError.notFound('Employee profile not found for this user');

  const dateKey = validateDateKey(date);
  const dayStart = new Date(`${dateKey}T00:00:00.000Z`);
  const dayEnd = new Date(`${dateKey}T23:59:59.999Z`);

  const [settings, holiday, leaveMap, existing] = await Promise.all([
    settingsService.getSettings(),
    holidayService.getHolidayByDate(dateKey),
    getApprovedLeaveDateMap(employee._id, dayStart, dayEnd),
    attendanceRepo.findByEmployeeAndDate(employee._id, dateKey),
  ]);

  if (leaveMap.has(dateKey)) {
    throw AppError.badRequest(`Cannot check in on ${dateKey}: approved leave exists for this date`);
  }

  if (existing) {
    if (existing.isLocked) {
      throw AppError.badRequest('Attendance record is locked for payroll and cannot be modified');
    }
    if (existing.status === 'on-leave') {
      throw AppError.badRequest(`Cannot check in on ${dateKey}: marked as on-leave`);
    }
    if (existing.checkIn) {
      throw AppError.conflict(`Already checked in for ${dateKey}`);
    }
  }

  const weekend = isWeekendDateKey(dateKey, settings.weekendDays);
  const isHol = Boolean(holiday);
  const now = new Date();
  const initialStatus = isHol ? 'holiday' : weekend ? 'weekend' : 'present';

  if (existing) {
    existing.checkIn = now;
    existing.isWeekend = weekend;
    existing.isHoliday = isHol;
    existing.status = initialStatus;
    existing.source = 'self';
    existing.verificationStatus = 'pending';
    if (typeof notes === 'string') existing.notes = notes.trim();
    const saved = await existing.save();
    await overtimeService.syncFromAttendance(saved);
    return saved;
  }

  return attendanceRepo.create({
    employee: employee._id,
    user: userId,
    date: dateKey,
    checkIn: now,
    status: initialStatus,
    isWeekend: weekend,
    isHoliday: isHol,
    source: 'self',
    verificationStatus: 'pending',
    notes: typeof notes === 'string' ? notes.trim() : '',
  });
};

const checkOut = async (userId, { date, notes } = {}) => {
  const { employee } = await resolveEmployeeForUser(userId);
  if (!employee) throw AppError.notFound('Employee profile not found for this user');

  const dateKey = validateDateKey(date);
  const [settings, record] = await Promise.all([
    settingsService.getSettings(),
    attendanceRepo.findByEmployeeAndDate(employee._id, dateKey),
  ]);

  if (!record || !record.checkIn) {
    throw AppError.badRequest(`No check-in found for ${dateKey}`);
  }
  if (record.isLocked) {
    throw AppError.badRequest('Attendance record is locked for payroll and cannot be modified');
  }
  if (record.checkOut) {
    throw AppError.conflict(`Already checked out for ${dateKey}`);
  }

  const now = new Date();
  const { workedMinutes, regularMinutes, overtimeMinutes } = computeHours(
    record.checkIn,
    now,
    record.isWeekend,
    record.isHoliday,
    settings.standardWorkMinutesPerDay
  );

  record.checkOut = now;
  record.workedMinutes = workedMinutes;
  record.regularMinutes = regularMinutes;
  record.overtimeMinutes = overtimeMinutes;
  record.status = deriveStatus(
    workedMinutes,
    record.isWeekend,
    record.isHoliday,
    null,
    settings.halfDayThresholdMinutes
  );
  record.verificationStatus = 'pending';
  if (typeof notes === 'string' && notes.trim()) {
    record.notes = notes.trim();
  }

  return record.save();
};

const getMyAttendance = async (userId, month) => {
  const { month: monthKey, startDate, endDate } = parseMonthRange(month);
  const [settings, holidayMap, { employee }] = await Promise.all([
    settingsService.getSettings(),
    holidayService.getHolidayMapForMonth(monthKey),
    resolveEmployeeForUser(userId),
  ]);

  if (!employee) {
    return {
      month: monthKey,
      employee: null,
      records: [],
      summary: {
        presentDays: 0,
        halfDays: 0,
        absentDays: 0,
        leaveDays: 0,
        holidayDays: 0,
        weekendWorkedDays: 0,
        totalWorkedMinutes: 0,
        totalRegularMinutes: 0,
        totalOvertimeMinutes: 0,
        pendingVerification: 0,
        verifiedCount: 0,
      },
      settings: {
        standardWorkMinutesPerDay: settings.standardWorkMinutesPerDay,
        halfDayThresholdMinutes: settings.halfDayThresholdMinutes,
        weekendDays: settings.weekendDays,
        defaultCurrency: settings.defaultCurrency,
      },
    };
  }

  const [dbRecords, leaveMap] = await Promise.all([
    attendanceRepo.findByEmployeeAndMonth(employee._id, monthKey),
    getApprovedLeaveDateMap(employee._id, startDate, endDate),
  ]);

  const realByDate = new Map(dbRecords.map((r) => [r.date, r]));
  const merged = dbRecords.map((r) => r.toObject());

  for (const [dateKey, leave] of leaveMap.entries()) {
    if (!realByDate.has(dateKey)) {
      merged.push({
        _id: null,
        employee: employee._id,
        user: userId,
        date: dateKey,
        checkIn: null,
        checkOut: null,
        status: 'on-leave',
        isWeekend: isWeekendDateKey(dateKey, settings.weekendDays),
        isHoliday: holidayMap.has(dateKey),
        workedMinutes: 0,
        regularMinutes: 0,
        overtimeMinutes: 0,
        verificationStatus: 'verified',
        source: 'leave-sync',
        leaveType: leave.type,
        leaveId: leave._id,
        isLocked: false,
        isVirtual: true,
        notes: leave.reason || '',
      });
    }
  }

  for (const [dateKey, holiday] of holidayMap.entries()) {
    if (!realByDate.has(dateKey) && !leaveMap.has(dateKey)) {
      merged.push({
        _id: null,
        employee: employee._id,
        user: userId,
        date: dateKey,
        checkIn: null,
        checkOut: null,
        status: 'holiday',
        isWeekend: isWeekendDateKey(dateKey, settings.weekendDays),
        isHoliday: true,
        holidayName: holiday.name,
        workedMinutes: 0,
        regularMinutes: 0,
        overtimeMinutes: 0,
        verificationStatus: 'verified',
        source: 'holiday-sync',
        isLocked: false,
        isVirtual: true,
        notes: holiday.name,
      });
    }
  }

  merged.sort((a, b) => a.date.localeCompare(b.date));

  const summary = {
    presentDays: 0,
    halfDays: 0,
    absentDays: 0,
    leaveDays: 0,
    holidayDays: 0,
    weekendWorkedDays: 0,
    totalWorkedMinutes: 0,
    totalRegularMinutes: 0,
    totalOvertimeMinutes: 0,
    pendingVerification: 0,
    verifiedCount: 0,
  };

  for (const rec of merged) {
    if (rec.status === 'present') summary.presentDays += 1;
    else if (rec.status === 'half-day') summary.halfDays += 1;
    else if (rec.status === 'absent') summary.absentDays += 1;
    else if (rec.status === 'on-leave') summary.leaveDays += 1;
    else if (rec.status === 'holiday') summary.holidayDays += 1;
    else if (rec.status === 'weekend' && rec.workedMinutes > 0) summary.weekendWorkedDays += 1;

    summary.totalWorkedMinutes += rec.workedMinutes || 0;
    summary.totalRegularMinutes += rec.regularMinutes || 0;
    summary.totalOvertimeMinutes += rec.overtimeMinutes || 0;

    if (!rec.isVirtual) {
      if (rec.verificationStatus === 'pending') summary.pendingVerification += 1;
      else if (rec.verificationStatus === 'verified') summary.verifiedCount += 1;
    }
  }

  return {
    month: monthKey,
    employee: {
      id: employee._id,
      name: employee.name,
      email: employee.email,
      position: employee.position,
    },
    records: merged,
    summary,
    settings: {
      standardWorkMinutesPerDay: settings.standardWorkMinutesPerDay,
      halfDayThresholdMinutes: settings.halfDayThresholdMinutes,
      weekendDays: settings.weekendDays,
      defaultCurrency: settings.defaultCurrency,
    },
  };
};

const requestCorrection = async (userId, attendanceId, { requestedCheckIn, requestedCheckOut, reason } = {}) => {
  const record = await attendanceRepo.findById(attendanceId);
  if (!record) throw AppError.notFound('Attendance record not found');
  if (record.user.toString() !== userId.toString()) {
    throw AppError.forbidden('You can only request corrections for your own attendance records');
  }
  if (record.isLocked) {
    throw AppError.badRequest('Attendance record is locked for payroll and cannot be modified');
  }
  if (!reason || typeof reason !== 'string' || !reason.trim()) {
    throw AppError.badRequest('Correction reason is required');
  }

  const reqIn = parseOptionalDate(requestedCheckIn, 'requestedCheckIn');
  const reqOut = parseOptionalDate(requestedCheckOut, 'requestedCheckOut');
  if (!reqIn && !reqOut) {
    throw AppError.badRequest('Provide requestedCheckIn and/or requestedCheckOut');
  }

  const effectiveIn = reqIn || record.checkIn;
  const effectiveOut = reqOut || record.checkOut;
  if (effectiveIn && effectiveOut && effectiveOut.getTime() < effectiveIn.getTime()) {
    throw AppError.badRequest('Requested check-out must be on or after check-in');
  }

  record.correctionRequest = {
    requestedCheckIn: reqIn,
    requestedCheckOut: reqOut,
    reason: reason.trim(),
    status: 'pending',
    requestedAt: new Date(),
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: '',
  };

  return record.save();
};

const upsertManualAttendance = async (hrUserId, { employeeId, date, checkIn, checkOut, status, notes } = {}) => {
  if (!employeeId) throw AppError.badRequest('employeeId is required');
  const employee = await employeeRepo.findById(employeeId);
  if (!employee) throw AppError.notFound('Employee not found');

  const dateKey = validateDateKey(date);
  const [settings, holiday, existing] = await Promise.all([
    settingsService.getSettings(),
    holidayService.getHolidayByDate(dateKey),
    attendanceRepo.findByEmployeeAndDate(employee._id, dateKey),
  ]);

  const weekend = isWeekendDateKey(dateKey, settings.weekendDays);
  const isHol = Boolean(holiday);

  if (status && !VALID_STATUSES.includes(status)) {
    throw AppError.badRequest(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  const parsedIn = parseOptionalDate(checkIn, 'checkIn');
  const parsedOut = parseOptionalDate(checkOut, 'checkOut');
  if (parsedIn && parsedOut && parsedOut.getTime() < parsedIn.getTime()) {
    throw AppError.badRequest('checkOut must be on or after checkIn');
  }

  if (existing && existing.isLocked) {
    throw AppError.badRequest('Attendance record is locked for payroll and cannot be modified');
  }

  const effectiveIn = checkIn !== undefined ? parsedIn : existing?.checkIn || null;
  const effectiveOut = checkOut !== undefined ? parsedOut : existing?.checkOut || null;
  const { workedMinutes, regularMinutes, overtimeMinutes } = computeHours(
    effectiveIn,
    effectiveOut,
    weekend,
    isHol,
    settings.standardWorkMinutesPerDay
  );
  const effectiveStatus = deriveStatus(
    workedMinutes,
    weekend,
    isHol,
    status,
    settings.halfDayThresholdMinutes
  );

  if (existing) {
    existing.checkIn = effectiveIn;
    existing.checkOut = effectiveOut;
    existing.isWeekend = weekend;
    existing.isHoliday = isHol;
    existing.workedMinutes = workedMinutes;
    existing.regularMinutes = regularMinutes;
    existing.overtimeMinutes = overtimeMinutes;
    existing.status = effectiveStatus;
    existing.source = 'hr';
    existing.verificationStatus = 'pending';
    existing.verifiedBy = null;
    existing.verifiedAt = null;
    if (typeof notes === 'string') existing.notes = notes.trim();
    const saved = await existing.save();
    await overtimeService.syncFromAttendance(saved);
    return saved;
  }

  const linkedUser = await userRepo.findByEmail(employee.email);

  return attendanceRepo.create({
    employee: employee._id,
    user: linkedUser ? linkedUser._id : hrUserId,
    date: dateKey,
    checkIn: effectiveIn,
    checkOut: effectiveOut,
    isWeekend: weekend,
    isHoliday: isHol,
    workedMinutes,
    regularMinutes,
    overtimeMinutes,
    status: effectiveStatus,
    source: 'hr',
    verificationStatus: 'pending',
    notes: typeof notes === 'string' ? notes.trim() : '',
  });
};

const listAttendance = async ({ month, employeeId, verificationStatus, correctionStatus } = {}) => {
  if (month) parseMonthRange(month);
  return attendanceRepo.findAll({ month, employeeId, verificationStatus, correctionStatus });
};

const verifyAttendance = async (hrUserId, attendanceId, { status, note } = {}) => {
  if (!['verified', 'rejected'].includes(status)) {
    throw AppError.badRequest('status must be verified or rejected');
  }

  const record = await attendanceRepo.findById(attendanceId);
  if (!record) throw AppError.notFound('Attendance record not found');
  if (record.isLocked) {
    throw AppError.badRequest('Attendance record is locked for payroll and cannot be modified');
  }

  record.verificationStatus = status;
  record.verifiedBy = hrUserId;
  record.verifiedAt = new Date();
  record.verificationNote = typeof note === 'string' ? note.trim() : '';

  await record.save();
  await overtimeService.syncFromAttendance(record);

  return attendanceRepo.findByIdPopulated(record._id);
};

const reviewCorrection = async (hrUserId, attendanceId, { status, reviewNote } = {}) => {
  if (!['approved', 'rejected'].includes(status)) {
    throw AppError.badRequest('status must be approved or rejected');
  }

  const [settings, record] = await Promise.all([
    settingsService.getSettings(),
    attendanceRepo.findById(attendanceId),
  ]);
  if (!record) throw AppError.notFound('Attendance record not found');
  if (record.isLocked) {
    throw AppError.badRequest('Attendance record is locked for payroll and cannot be modified');
  }
  if (!record.correctionRequest || record.correctionRequest.status !== 'pending') {
    throw AppError.badRequest('No pending correction request found on this attendance record');
  }

  if (status === 'approved') {
    const newIn = record.correctionRequest.requestedCheckIn || record.checkIn;
    const newOut = record.correctionRequest.requestedCheckOut || record.checkOut;
    const { workedMinutes, regularMinutes, overtimeMinutes } = computeHours(
      newIn,
      newOut,
      record.isWeekend,
      record.isHoliday,
      settings.standardWorkMinutesPerDay
    );
    record.checkIn = newIn;
    record.checkOut = newOut;
    record.workedMinutes = workedMinutes;
    record.regularMinutes = regularMinutes;
    record.overtimeMinutes = overtimeMinutes;
    record.status = deriveStatus(
      workedMinutes,
      record.isWeekend,
      record.isHoliday,
      null,
      settings.halfDayThresholdMinutes
    );
    record.verificationStatus = 'pending';
    record.verifiedBy = null;
    record.verifiedAt = null;
  }

  record.correctionRequest.status = status;
  record.correctionRequest.reviewedBy = hrUserId;
  record.correctionRequest.reviewedAt = new Date();
  record.correctionRequest.reviewNote = typeof reviewNote === 'string' ? reviewNote.trim() : '';

  await record.save();
  if (status === 'approved') {
    await overtimeService.syncFromAttendance(record);
  }
  return attendanceRepo.findByIdPopulated(record._id);
};

module.exports = {
  formatDateKey,
  validateDateKey,
  parseMonthRange,
  isWeekendDateKey,
  computeHours,
  checkIn,
  checkOut,
  getMyAttendance,
  requestCorrection,
  upsertManualAttendance,
  listAttendance,
  verifyAttendance,
  reviewCorrection,
};
