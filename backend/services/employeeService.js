const repo = require('../repositories/employeeRepository');
const leaveTypeService = require('./leaveTypeService');
const leaveAdjustmentRepo = require('../repositories/leaveAdjustmentRepository');
const settingsService = require('./settingsService');
const lifecycleService = require('./lifecycleService');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// Parse + clamp `page`/`limit` from whatever the controller hands us. Defensive:
// a malicious or buggy caller can't pass `?limit=1000000` and eat the heap.
const clampPaging = ({ page, limit } = {}) => ({
  page: Math.max(1, Number.parseInt(page, 10) || 1),
  limit: Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(limit, 10) || DEFAULT_LIMIT)),
});

const listEmployees = async (rawPaging) => {
  const { page, limit } = clampPaging(rawPaging);
  const [items, total] = await Promise.all([repo.findAll({ page, limit }), repo.count()]);
  return { items, page, limit, total, hasMore: page * limit < total };
};

const getEmployee = (id) => repo.findById(id);

const createEmployee = async (data, actorUserId = null) => {
  const [activeTypes, settings] = await Promise.all([
    leaveTypeService.listLeaveTypes({ activeOnly: true }),
    settingsService.getSettings(),
  ]);
  const hasExplicitBalances = data.leaveBalances && Object.keys(data.leaveBalances).length > 0;

  let payload = {
    ...data,
    employmentStatus: data.employmentStatus || 'onboarding',
    joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
    compensation: {
      monthlySalary: data.compensation?.monthlySalary ?? 0,
      hourlyRate: data.compensation?.hourlyRate ?? 0,
      otMultiplier: data.compensation?.otMultiplier ?? settings.defaultOtMultiplier ?? 1.5,
      weekendOtMultiplier: data.compensation?.weekendOtMultiplier ?? settings.defaultWeekendOtMultiplier ?? 2.0,
      currency: data.compensation?.currency || settings.defaultCurrency || 'INR',
    },
  };
  if (!hasExplicitBalances) {
    const initialBalances = {};
    for (const lt of activeTypes) {
      initialBalances[lt.code] = lt.defaultAnnualQuota || 0;
    }
    payload = { ...payload, leaveBalances: initialBalances };
  }

  const employee = await repo.create(payload);

  if (!hasExplicitBalances) {
    const logs = activeTypes
      .filter((lt) => (lt.defaultAnnualQuota || 0) > 0)
      .map((lt) => ({
        employee: employee._id,
        leaveTypeCode: lt.code,
        action: 'init',
        delta: lt.defaultAnnualQuota,
        previousBalance: 0,
        newBalance: lt.defaultAnnualQuota,
        reason: 'Initial annual quota assigned on employee creation',
      }));
    if (logs.length > 0) {
      await leaveAdjustmentRepo.insertMany(logs);
    }
  }

  // Auto-start default onboarding workflow for the new employee
  await lifecycleService.startOnboarding(
    employee._id,
    { startDate: employee.joiningDate },
    actorUserId
  );

  return repo.findById(employee._id);
};

const updateEmployee = (id, data) => repo.update(id, data);

const deleteEmployee = async (id) => {
  const removed = await repo.remove(id);
  if (!removed) {
    const AppError = require('../utils/AppError');
    throw AppError.notFound(`Employee ${id} not found`);
  }
  return removed;
};

module.exports = {
  listEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};
