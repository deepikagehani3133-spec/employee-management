const leaveRepo = require('../repositories/leaveRepository');
const employeeRepo = require('../repositories/employeeRepository');
const userRepo = require('../repositories/userRepository');
const leaveTypeService = require('./leaveTypeService');
const leaveAdjustmentRepo = require('../repositories/leaveAdjustmentRepository');
const { hasPermission } = require('../config/permissions');
const AppError = require('../utils/AppError');

const getBalanceValue = (employee, code) => {
  if (!employee?.leaveBalances) return 0;
  if (typeof employee.leaveBalances.get === 'function') {
    return Number(employee.leaveBalances.get(code) ?? 0);
  }
  return Number(employee.leaveBalances[code] ?? 0);
};

const setBalanceValue = (employee, code, value) => {
  if (!employee.leaveBalances || typeof employee.leaveBalances.set !== 'function') {
    employee.leaveBalances = new Map(Object.entries(employee.leaveBalances || {}));
  }
  employee.leaveBalances.set(code, value);
};

const balancesToPlainObject = (employee, leaveTypes = []) => {
  const result = {};
  if (employee?.leaveBalances) {
    if (typeof employee.leaveBalances.entries === 'function') {
      for (const [k, v] of employee.leaveBalances.entries()) {
        result[k] = Number(v ?? 0);
      }
    } else {
      for (const [k, v] of Object.entries(employee.leaveBalances)) {
        result[k] = Number(v ?? 0);
      }
    }
  }
  for (const lt of leaveTypes) {
    if (result[lt.code] === undefined) {
      result[lt.code] = 0;
    }
  }
  return result;
};

const parseUtcDateOnly = (value, label) => {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) {
    throw AppError.badRequest(`Invalid ${label}`);
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const calculateDays = (startDate, endDate) => {
  const start = parseUtcDateOnly(startDate, 'start date');
  const end = parseUtcDateOnly(endDate, 'end date');
  const diffTime = end.getTime() - start.getTime();
  if (diffTime < 0) {
    return 0;
  }
  return Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
};

const requestLeave = async (
  userId,
  { employeeId, type, startDate, endDate, reason },
  userRole = 'EMPLOYEE',
  userPermissions = []
) => {
  const normalizedType = String(type || '').toLowerCase().trim();
  const leaveType = await leaveTypeService.getLeaveTypeByCode(normalizedType);
  if (!leaveType) {
    throw AppError.badRequest(`Unknown leave type: "${normalizedType}"`);
  }
  if (!leaveType.isActive) {
    throw AppError.badRequest(`Leave type "${leaveType.label}" is currently inactive`);
  }

  const user = await userRepo.findById(userId);
  if (!user) {
    throw AppError.unauthorized('User not found');
  }

  let employee;
  if (employeeId) {
    employee = await employeeRepo.findById(employeeId);
    if (!employee) {
      throw AppError.notFound('Employee profile not found');
    }
    const canManageOthers =
      hasPermission(userPermissions, ['leaves.approve']) || ['HR', 'ADMIN'].includes(userRole);
    if (!canManageOthers && employee.email !== user.email) {
      throw AppError.forbidden('You can only request leave for your own employee profile');
    }
  } else if (user.email) {
    employee = await employeeRepo.findByEmail(user.email);
  }

  if (!employee) {
    throw AppError.notFound('Employee profile not found');
  }

  const start = parseUtcDateOnly(startDate, 'start date');
  const end = parseUtcDateOnly(endDate, 'end date');
  const daysRequested = calculateDays(start, end);
  if (daysRequested <= 0) {
    throw AppError.badRequest('End date must be on or after start date');
  }

  if (leaveType.maxDaysPerRequest > 0 && daysRequested > leaveType.maxDaysPerRequest) {
    throw AppError.badRequest(
      `${leaveType.label} allows at most ${leaveType.maxDaysPerRequest} day(s) per request`
    );
  }

  const currentBalance = getBalanceValue(employee, normalizedType);
  if (currentBalance < daysRequested) {
    throw AppError.badRequest(
      `Insufficient leave balance. Requested: ${daysRequested}, Available: ${currentBalance}`
    );
  }

  const overlaps = await leaveRepo.findByEmployeeAndDateRange(employee._id, start, end);
  const activeOverlaps = overlaps.filter((l) => !['rejected', 'cancelled'].includes(l.status));
  if (activeOverlaps.length > 0) {
    throw AppError.badRequest('Leave request overlaps with existing pending or approved leave dates');
  }

  return leaveRepo.create({
    employee: employee._id,
    user: userId,
    type: normalizedType,
    startDate: start,
    endDate: end,
    reason,
    status: 'pending',
  });
};

const getLeavesByUser = async (userId) => leaveRepo.findByUserId(userId);

const getMyBalances = async (userId) => {
  const user = await userRepo.findById(userId);
  if (!user) {
    throw AppError.unauthorized('User not found');
  }
  const [employee, leaveTypes] = await Promise.all([
    employeeRepo.findByEmail(user.email),
    leaveTypeService.listLeaveTypes({ activeOnly: true }),
  ]);

  if (!employee) {
    return {
      employee: null,
      leaveBalances: balancesToPlainObject(null, leaveTypes),
      leaveTypes,
    };
  }

  return {
    employee: {
      id: employee._id,
      name: employee.name,
      email: employee.email,
      position: employee.position,
    },
    leaveBalances: balancesToPlainObject(employee, leaveTypes),
    leaveTypes,
  };
};

const getEmployeeBalances = async (employeeId) => {
  const [employee, leaveTypes] = await Promise.all([
    employeeRepo.findById(employeeId),
    leaveTypeService.listLeaveTypes({ activeOnly: false }),
  ]);
  if (!employee) {
    throw AppError.notFound('Employee not found');
  }
  return {
    employee: {
      id: employee._id,
      name: employee.name,
      email: employee.email,
      position: employee.position,
    },
    leaveBalances: balancesToPlainObject(employee, leaveTypes),
    leaveTypes,
  };
};

const getAllLeaves = async () => leaveRepo.findAll();

const updateLeaveStatus = async (leaveId, status, actorUserId = null) => {
  const leave = await leaveRepo.findById(leaveId);
  if (!leave) {
    throw AppError.notFound('Leave request not found');
  }

  if (leave.status !== 'pending') {
    throw AppError.badRequest('Only pending leave requests can be updated');
  }

  if (status === 'approved') {
    const employee = await employeeRepo.findById(leave.employee);
    if (!employee) {
      throw AppError.notFound('Employee profile not found');
    }
    const days = calculateDays(leave.startDate, leave.endDate);
    const currentBalance = getBalanceValue(employee, leave.type);

    if (currentBalance < days) {
      throw AppError.badRequest('Employee no longer has sufficient leave balance');
    }

    const newBalance = currentBalance - days;
    setBalanceValue(employee, leave.type, newBalance);
    await employee.save();

    await leaveAdjustmentRepo.create({
      employee: employee._id,
      leaveTypeCode: leave.type,
      action: 'leave-approved',
      delta: -days,
      previousBalance: currentBalance,
      newBalance,
      reason: `Leave approved (${leave.startDate.toISOString().slice(0, 10)} to ${leave.endDate.toISOString().slice(0, 10)})`,
      adjustedBy: actorUserId,
      leave: leave._id,
    });
  }

  return leaveRepo.updateStatus(leaveId, status);
};

const cancelLeave = async (userId, leaveId, userRole, userPermissions = []) => {
  const leave = await leaveRepo.findById(leaveId);
  if (!leave) {
    throw AppError.notFound('Leave request not found');
  }

  const isOwner = leave.user.toString() === userId.toString();
  const canManageOthers =
    hasPermission(userPermissions, ['leaves.approve']) || ['HR', 'ADMIN'].includes(userRole);
  if (!isOwner && !canManageOthers) {
    throw AppError.forbidden('You are not authorized to cancel this leave request');
  }

  if (['cancelled', 'rejected'].includes(leave.status)) {
    throw AppError.badRequest(`Cannot cancel leave request that is already ${leave.status}`);
  }

  if (leave.status === 'approved') {
    const employee = await employeeRepo.findById(leave.employee);
    if (employee) {
      const days = calculateDays(leave.startDate, leave.endDate);
      const currentBalance = getBalanceValue(employee, leave.type);
      const newBalance = currentBalance + days;
      setBalanceValue(employee, leave.type, newBalance);
      await employee.save();

      await leaveAdjustmentRepo.create({
        employee: employee._id,
        leaveTypeCode: leave.type,
        action: 'leave-cancelled',
        delta: days,
        previousBalance: currentBalance,
        newBalance,
        reason: `Approved leave cancelled (${leave.startDate.toISOString().slice(0, 10)} to ${leave.endDate.toISOString().slice(0, 10)})`,
        adjustedBy: userId,
        leave: leave._id,
      });
    }
  }

  return leaveRepo.updateStatus(leaveId, 'cancelled');
};

const adjustBalance = async (
  actorUserId,
  { employeeId, leaveTypeCode, action, amount, reason } = {}
) => {
  if (!employeeId) {
    throw AppError.badRequest('employeeId is required');
  }
  const normalizedCode = String(leaveTypeCode || '').toLowerCase().trim();
  const leaveType = await leaveTypeService.getLeaveTypeByCode(normalizedCode);
  if (!leaveType) {
    throw AppError.badRequest(`Unknown leave type: "${normalizedCode}"`);
  }
  if (!['add', 'deduct', 'set'].includes(action)) {
    throw AppError.badRequest('action must be add, deduct, or set');
  }
  const numAmount = Number(amount);
  if (Number.isNaN(numAmount) || numAmount < 0 || (action !== 'set' && numAmount === 0)) {
    throw AppError.badRequest(
      action === 'set' ? 'amount must be a non-negative number' : 'amount must be greater than 0'
    );
  }
  if (!reason || typeof reason !== 'string' || !reason.trim()) {
    throw AppError.badRequest('reason is required for balance adjustments');
  }

  const employee = await employeeRepo.findById(employeeId);
  if (!employee) {
    throw AppError.notFound('Employee not found');
  }

  const previousBalance = getBalanceValue(employee, normalizedCode);
  let newBalance;
  if (action === 'add') newBalance = previousBalance + numAmount;
  else if (action === 'deduct') newBalance = previousBalance - numAmount;
  else newBalance = numAmount;

  if (newBalance < 0) {
    throw AppError.badRequest(
      `Cannot deduct ${numAmount} day(s): employee only has ${previousBalance} day(s) of ${leaveType.label}`
    );
  }

  setBalanceValue(employee, normalizedCode, newBalance);
  await employee.save();

  const adjustment = await leaveAdjustmentRepo.create({
    employee: employee._id,
    leaveTypeCode: normalizedCode,
    action,
    delta: newBalance - previousBalance,
    previousBalance,
    newBalance,
    reason: reason.trim(),
    adjustedBy: actorUserId,
  });

  return {
    adjustment,
    leaveBalances: balancesToPlainObject(employee, await leaveTypeService.listLeaveTypes({ activeOnly: false })),
  };
};

const grantAnnualQuota = async (
  actorUserId,
  { employeeId, leaveTypeCode, mode = 'add', reason = 'Annual quota granted' } = {}
) => {
  if (!['add', 'set'].includes(mode)) {
    throw AppError.badRequest('mode must be add or set');
  }

  const allActive = await leaveTypeService.listLeaveTypes({ activeOnly: true });
  const targetTypes = leaveTypeCode
    ? allActive.filter((lt) => lt.code === String(leaveTypeCode).toLowerCase().trim())
    : allActive;

  if (targetTypes.length === 0) {
    throw AppError.badRequest('No matching active leave types found');
  }

  let employees;
  if (employeeId) {
    const emp = await employeeRepo.findById(employeeId);
    if (!emp) {
      throw AppError.notFound('Employee not found');
    }
    employees = [emp];
  } else {
    employees = await employeeRepo.findAllUnpaginated();
  }

  const logs = [];
  let employeesUpdated = 0;

  for (const emp of employees) {
    let changed = false;
    for (const lt of targetTypes) {
      const quota = Number(lt.defaultAnnualQuota || 0);
      const prev = getBalanceValue(emp, lt.code);
      const next = mode === 'add' ? prev + quota : quota;
      if (next !== prev) {
        setBalanceValue(emp, lt.code, next);
        logs.push({
          employee: emp._id,
          leaveTypeCode: lt.code,
          action: 'grant-quota',
          delta: next - prev,
          previousBalance: prev,
          newBalance: next,
          reason: typeof reason === 'string' && reason.trim() ? reason.trim() : 'Annual quota granted',
          adjustedBy: actorUserId,
        });
        changed = true;
      }
    }
    if (changed) {
      await emp.save();
      employeesUpdated += 1;
    }
  }

  if (logs.length > 0) {
    await leaveAdjustmentRepo.insertMany(logs);
  }

  return {
    employeesUpdated,
    adjustmentsCreated: logs.length,
    leaveTypesApplied: targetTypes.map((lt) => ({ code: lt.code, label: lt.label, defaultAnnualQuota: lt.defaultAnnualQuota })),
  };
};

const getBalanceHistory = ({ employeeId, leaveTypeCode, limit } = {}) =>
  leaveAdjustmentRepo.findAll({ employeeId, leaveTypeCode, limit });

module.exports = {
  getBalanceValue,
  balancesToPlainObject,
  requestLeave,
  getLeavesByUser,
  getMyBalances,
  getEmployeeBalances,
  getAllLeaves,
  updateLeaveStatus,
  cancelLeave,
  adjustBalance,
  grantAnnualQuota,
  getBalanceHistory,
};
