const payrollRepo = require('../repositories/payrollRepository');
const employeeRepo = require('../repositories/employeeRepository');
const userRepo = require('../repositories/userRepository');
const attendanceRepo = require('../repositories/attendanceRepository');
const overtimeRepo = require('../repositories/overtimeRepository');
const leaveRepo = require('../repositories/leaveRepository');
const leaveTypeService = require('./leaveTypeService');
const settingsService = require('./settingsService');
const holidayService = require('./holidayService');
const AppError = require('../utils/AppError');

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const parseMonth = (month, weekendDays = [0, 6]) => {
  if (!month || typeof month !== 'string' || !MONTH_REGEX.test(month)) {
    throw AppError.badRequest('month must be in YYYY-MM format');
  }
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const startDate = new Date(Date.UTC(year, monthIndex, 1));
  const endDate = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
  const daysInMonth = endDate.getUTCDate();

  let workingDaysInMonth = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dow = new Date(Date.UTC(year, monthIndex, day)).getUTCDay();
    if (!weekendDays.includes(dow)) {
      workingDaysInMonth += 1;
    }
  }

  return { month, startDate, endDate, workingDaysInMonth };
};

const getLeaveDayBreakdown = async (
  employeeId,
  startDate,
  endDate,
  excludeDatesSet,
  weekendDays,
  paidByTypeCode
) => {
  const leaves = await leaveRepo.findApprovedByEmployeeAndDateRange(employeeId, startDate, endDate);
  const paidDates = new Set();
  const unpaidDates = new Set();

  for (const leave of leaves) {
    const isPaid = paidByTypeCode.has(leave.type) ? paidByTypeCode.get(leave.type) : true;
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
      const dow = cursor.getUTCDay();
      const key = cursor.toISOString().slice(0, 10);
      if (!weekendDays.includes(dow) && !excludeDatesSet.has(key)) {
        if (isPaid) paidDates.add(key);
        else unpaidDates.add(key);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  return { paidLeaveDays: paidDates.size, unpaidLeaveDays: unpaidDates.size };
};

const recomputeRunTotals = async (run) => {
  const items = await payrollRepo.findItemsByRunIdRaw(run._id);
  let totalRegularHours = 0;
  let totalOtHours = 0;
  let totalGrossPay = 0;
  let totalDeductions = 0;
  let totalNetPay = 0;

  for (const item of items) {
    totalRegularHours += item.regularHours || 0;
    totalOtHours += (item.weekdayOtHours || 0) + (item.weekendOtHours || 0) + (item.holidayOtHours || 0);
    totalGrossPay += item.grossPay || 0;
    totalDeductions += item.deductions || 0;
    totalNetPay += item.netPay || 0;
  }

  run.totalEmployees = items.length;
  run.totalRegularHours = round2(totalRegularHours);
  run.totalOtHours = round2(totalOtHours);
  run.totalGrossPay = round2(totalGrossPay);
  run.totalDeductions = round2(totalDeductions);
  run.totalNetPay = round2(totalNetPay);
  return run.save();
};

const generateDraftRun = async (hrUserId, { month } = {}) => {
  const settings = await settingsService.getSettings();
  const weekendDays = Array.isArray(settings.weekendDays) ? settings.weekendDays : [0, 6];
  const standardHoursPerDay = (settings.standardWorkMinutesPerDay || 480) / 60;
  const { month: monthKey, startDate, endDate, workingDaysInMonth } = parseMonth(month, weekendDays);

  let run = await payrollRepo.findRunByMonth(monthKey);
  if (run && run.status === 'finalized') {
    throw AppError.badRequest(`Payroll run for ${monthKey} is already finalized and locked`);
  }

  const preservedByEmployee = new Map();
  if (run) {
    const existingItems = await payrollRepo.findItemsByRunIdRaw(run._id);
    for (const item of existingItems) {
      preservedByEmployee.set(item.employee.toString(), {
        bonus: item.bonus || 0,
        deductions: item.deductions || 0,
        notes: item.notes || '',
      });
    }
  } else {
    run = await payrollRepo.createRun({
      month: monthKey,
      status: 'draft',
      createdBy: hrUserId,
    });
  }

  const [employees, allAttendance, allOvertime, leaveTypes, holidayMap] = await Promise.all([
    employeeRepo.findAllUnpaginated(),
    attendanceRepo.findByMonth(monthKey),
    overtimeRepo.findByMonth(monthKey),
    leaveTypeService.listLeaveTypes({ activeOnly: false }),
    holidayService.getHolidayMapForMonth(monthKey),
  ]);

  const paidByTypeCode = new Map(leaveTypes.map((lt) => [lt.code, Boolean(lt.isPaid)]));

  const warnings = [];
  const pendingAttendanceCount = allAttendance.filter((a) => a.verificationStatus === 'pending').length;
  const pendingOvertimeCount = allOvertime.filter((o) => o.status === 'pending').length;
  if (pendingAttendanceCount > 0) {
    warnings.push(`${pendingAttendanceCount} attendance record(s) in ${monthKey} are still pending verification and excluded.`);
  }
  if (pendingOvertimeCount > 0) {
    warnings.push(`${pendingOvertimeCount} overtime record(s) in ${monthKey} are still pending approval and excluded.`);
  }

  const itemsToInsert = [];

  for (const emp of employees) {
    const empIdStr = emp._id.toString();
    const linkedUser = await userRepo.findByEmail(emp.email);

    const verifiedAttendance = allAttendance.filter(
      (a) => a.employee.toString() === empIdStr && a.verificationStatus === 'verified'
    );
    const verifiedDatesSet = new Set(verifiedAttendance.map((a) => a.date));

    let presentDays = 0;
    let halfDays = 0;
    let regularMinutes = 0;
    const attendanceIds = [];

    for (const att of verifiedAttendance) {
      attendanceIds.push(att._id);
      if (att.status === 'present') presentDays += 1;
      else if (att.status === 'half-day') halfDays += 1;
      regularMinutes += att.regularMinutes || 0;
    }

    // Paid weekday holidays (not already counted as verified attendance)
    let holidayDays = 0;
    for (const [dateKey, holiday] of holidayMap.entries()) {
      const dow = new Date(`${dateKey}T00:00:00.000Z`).getUTCDay();
      if (holiday.isPaid && !weekendDays.includes(dow) && !verifiedDatesSet.has(dateKey)) {
        holidayDays += 1;
      }
    }

    const excludeForLeaves = new Set([...verifiedDatesSet, ...holidayMap.keys()]);
    const { paidLeaveDays, unpaidLeaveDays } = await getLeaveDayBreakdown(
      emp._id,
      startDate,
      endDate,
      excludeForLeaves,
      weekendDays,
      paidByTypeCode
    );

    const payableDays = Math.min(
      workingDaysInMonth,
      round2(presentDays + paidLeaveDays + holidayDays + 0.5 * halfDays)
    );
    const regularHours = round2(regularMinutes / 60);

    const approvedOt = allOvertime.filter(
      (o) => o.employee.toString() === empIdStr && o.status === 'approved'
    );
    let weekdayOtHours = 0;
    let weekendOtHours = 0;
    let holidayOtHours = 0;
    const overtimeIds = [];

    for (const ot of approvedOt) {
      overtimeIds.push(ot._id);
      if (ot.isHoliday) holidayOtHours += ot.overtimeHours || 0;
      else if (ot.isWeekend) weekendOtHours += ot.overtimeHours || 0;
      else weekdayOtHours += ot.overtimeHours || 0;
    }
    weekdayOtHours = round2(weekdayOtHours);
    weekendOtHours = round2(weekendOtHours);
    holidayOtHours = round2(holidayOtHours);

    const monthlySalary = emp.compensation?.monthlySalary || 0;
    const configuredHourlyRate = emp.compensation?.hourlyRate || 0;
    const otMultiplier = emp.compensation?.otMultiplier ?? settings.defaultOtMultiplier ?? 1.5;
    const weekendOtMultiplier = emp.compensation?.weekendOtMultiplier ?? settings.defaultWeekendOtMultiplier ?? 2.0;
    const holidayOtMultiplier = settings.defaultHolidayOtMultiplier ?? 2.0;
    const currency = emp.compensation?.currency || settings.defaultCurrency || 'INR';

    const effectiveHourlyRate =
      configuredHourlyRate > 0
        ? configuredHourlyRate
        : workingDaysInMonth > 0 && monthlySalary > 0
          ? round2(monthlySalary / (workingDaysInMonth * standardHoursPerDay))
          : 0;

    const basePay =
      monthlySalary > 0 && workingDaysInMonth > 0
        ? round2((monthlySalary / workingDaysInMonth) * payableDays)
        : round2(regularHours * effectiveHourlyRate);

    const otPay = round2(
      weekdayOtHours * effectiveHourlyRate * otMultiplier +
        weekendOtHours * effectiveHourlyRate * weekendOtMultiplier +
        holidayOtHours * effectiveHourlyRate * holidayOtMultiplier
    );

    const preserved = preservedByEmployee.get(empIdStr) || { bonus: 0, deductions: 0, notes: '' };
    const bonus = round2(preserved.bonus);
    const deductions = round2(preserved.deductions);
    const grossPay = round2(basePay + otPay + bonus);
    const netPay = round2(grossPay - deductions);

    itemsToInsert.push({
      payrollRun: run._id,
      employee: emp._id,
      user: linkedUser ? linkedUser._id : null,
      month: monthKey,
      currency,
      workingDaysInMonth,
      presentDays,
      halfDays,
      leaveDays: paidLeaveDays,
      unpaidLeaveDays,
      holidayDays,
      payableDays,
      regularHours,
      weekdayOtHours,
      weekendOtHours,
      holidayOtHours,
      monthlySalary,
      hourlyRate: effectiveHourlyRate,
      otMultiplier,
      weekendOtMultiplier,
      basePay,
      otPay,
      bonus,
      deductions,
      grossPay,
      netPay,
      notes: preserved.notes,
      attendanceIds,
      overtimeIds,
    });
  }

  await payrollRepo.deleteItemsByRunId(run._id);
  if (itemsToInsert.length > 0) {
    await payrollRepo.insertManyItems(itemsToInsert);
  }

  run.warnings = warnings;
  await recomputeRunTotals(run);

  const [populatedRun, items] = await Promise.all([
    payrollRepo.findRunByIdPopulated(run._id),
    payrollRepo.findItemsByRunId(run._id),
  ]);

  return { run: populatedRun, items };
};

const listRuns = () => payrollRepo.findAllRuns();

const getRunDetails = async (runId) => {
  const run = await payrollRepo.findRunByIdPopulated(runId);
  if (!run) throw AppError.notFound('Payroll run not found');
  const items = await payrollRepo.findItemsByRunId(run._id);
  return { run, items };
};

const updateDraftItem = async (itemId, { bonus, deductions, notes } = {}) => {
  const item = await payrollRepo.findItemById(itemId);
  if (!item) throw AppError.notFound('Payroll item not found');

  const run = await payrollRepo.findRunById(item.payrollRun);
  if (!run) throw AppError.notFound('Parent payroll run not found');
  if (run.status === 'finalized') {
    throw AppError.badRequest('Cannot edit items in a finalized payroll run');
  }

  if (bonus !== undefined) {
    const parsedBonus = Number(bonus);
    if (Number.isNaN(parsedBonus) || parsedBonus < 0) {
      throw AppError.badRequest('bonus must be a non-negative number');
    }
    item.bonus = round2(parsedBonus);
  }

  if (deductions !== undefined) {
    const parsedDeductions = Number(deductions);
    if (Number.isNaN(parsedDeductions) || parsedDeductions < 0) {
      throw AppError.badRequest('deductions must be a non-negative number');
    }
    item.deductions = round2(parsedDeductions);
  }

  if (typeof notes === 'string') {
    item.notes = notes.trim();
  }

  item.grossPay = round2(item.basePay + item.otPay + item.bonus);
  item.netPay = round2(item.grossPay - item.deductions);
  await item.save();
  await recomputeRunTotals(run);

  const [populatedRun, populatedItem] = await Promise.all([
    payrollRepo.findRunByIdPopulated(run._id),
    payrollRepo.findItemByIdPopulated(item._id),
  ]);

  return { item: populatedItem, run: populatedRun };
};

const finalizeRun = async (hrUserId, runId) => {
  const run = await payrollRepo.findRunById(runId);
  if (!run) throw AppError.notFound('Payroll run not found');
  if (run.status === 'finalized') {
    throw AppError.badRequest(`Payroll run for ${run.month} is already finalized`);
  }

  const items = await payrollRepo.findItemsByRunIdRaw(run._id);
  const allAttendanceIds = [];
  const allOvertimeIds = [];

  for (const item of items) {
    for (const id of item.attendanceIds || []) allAttendanceIds.push(id);
    for (const id of item.overtimeIds || []) allOvertimeIds.push(id);
  }

  if (allAttendanceIds.length > 0) await attendanceRepo.lockMany(allAttendanceIds, run._id);
  if (allOvertimeIds.length > 0) await overtimeRepo.lockMany(allOvertimeIds, run._id);

  run.status = 'finalized';
  run.finalizedBy = hrUserId;
  run.finalizedAt = new Date();
  await run.save();

  const [populatedRun, populatedItems] = await Promise.all([
    payrollRepo.findRunByIdPopulated(run._id),
    payrollRepo.findItemsByRunId(run._id),
  ]);

  return { run: populatedRun, items: populatedItems };
};

const getMyPayslips = (userId) => payrollRepo.findFinalizedItemsByUserId(userId);

const escapeCsv = (value) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const exportRunCsv = async (runId) => {
  const { run, items } = await getRunDetails(runId);
  const headers = [
    'Month',
    'Employee Name',
    'Email',
    'Position',
    'Currency',
    'Working Days',
    'Present Days',
    'Half Days',
    'Paid Leave Days',
    'Unpaid Leave Days',
    'Holiday Days',
    'Payable Days',
    'Regular Hours',
    'Weekday OT Hours',
    'Weekend OT Hours',
    'Holiday OT Hours',
    'Monthly Salary',
    'Hourly Rate',
    'Base Pay',
    'OT Pay',
    'Bonus',
    'Deductions',
    'Gross Pay',
    'Net Pay',
    'Notes',
  ];

  const rows = items.map((item) => [
    run.month,
    item.employee?.name || '',
    item.employee?.email || '',
    item.employee?.position || '',
    item.currency,
    item.workingDaysInMonth,
    item.presentDays,
    item.halfDays,
    item.leaveDays,
    item.unpaidLeaveDays,
    item.holidayDays,
    item.payableDays,
    item.regularHours,
    item.weekdayOtHours,
    item.weekendOtHours,
    item.holidayOtHours,
    item.monthlySalary,
    item.hourlyRate,
    item.basePay,
    item.otPay,
    item.bonus,
    item.deductions,
    item.grossPay,
    item.netPay,
    item.notes,
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  return { filename: `payroll-${run.month}.csv`, csv };
};

module.exports = {
  parseMonth,
  generateDraftRun,
  listRuns,
  getRunDetails,
  updateDraftItem,
  finalizeRun,
  getMyPayslips,
  exportRunCsv,
};
