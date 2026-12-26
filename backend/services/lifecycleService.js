const checklistTemplateRepo = require('../repositories/checklistTemplateRepository');
const lifecycleRepo = require('../repositories/lifecycleRepository');
const assetRepo = require('../repositories/assetRepository');
const employeeRepo = require('../repositories/employeeRepository');
const userRepo = require('../repositories/userRepository');
const leaveTypeService = require('./leaveTypeService');
const settingsService = require('./settingsService');
const overtimeRepo = require('../repositories/overtimeRepository');
const { hasPermission } = require('../config/permissions');
const AppError = require('../utils/AppError');

const DEFAULT_TEMPLATES = [
  {
    name: 'Standard Onboarding',
    type: 'onboarding',
    description: 'Default checklist for welcoming and equipping new hires.',
    isDefault: true,
    isActive: true,
    items: [
      { title: 'Submit signed offer letter & ID documents', category: 'HR', assigneeType: 'EMPLOYEE', dueOffsetDays: 1, isRequired: true },
      { title: 'Complete bank & payroll tax details', category: 'Finance', assigneeType: 'EMPLOYEE', dueOffsetDays: 2, isRequired: true },
      { title: 'Create work email & system accounts', category: 'IT', assigneeType: 'HR', dueOffsetDays: 0, isRequired: true },
      { title: 'Assign laptop & office ID card', category: 'Admin', assigneeType: 'HR', dueOffsetDays: 1, isRequired: true },
      { title: 'Team introduction & role orientation', category: 'Manager', assigneeType: 'MANAGER', dueOffsetDays: 3, isRequired: false },
    ],
  },
  {
    name: 'Standard Offboarding',
    type: 'offboarding',
    description: 'Default exit checklist covering handover, asset return, and settlement.',
    isDefault: true,
    isActive: true,
    items: [
      { title: 'Complete knowledge transfer & project handover', category: 'Manager', assigneeType: 'EMPLOYEE', dueOffsetDays: -3, isRequired: true },
      { title: 'Conduct exit interview', category: 'HR', assigneeType: 'HR', dueOffsetDays: -1, isRequired: true },
      { title: 'Return laptop, ID card & access keys', category: 'Admin', assigneeType: 'EMPLOYEE', dueOffsetDays: 0, isRequired: true },
      { title: 'Revoke email & internal system access', category: 'IT', assigneeType: 'HR', dueOffsetDays: 0, isRequired: true },
      { title: 'Review Full & Final settlement calculation', category: 'Finance', assigneeType: 'HR', dueOffsetDays: 0, isRequired: true },
    ],
  },
];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const ensureDefaultTemplates = async () => {
  const existing = await checklistTemplateRepo.count();
  if (existing === 0) {
    await checklistTemplateRepo.insertMany(DEFAULT_TEMPLATES);
  }
};

// --- Template CRUD ---
const listTemplates = async ({ type, activeOnly = false } = {}) => {
  await ensureDefaultTemplates();
  return checklistTemplateRepo.findAll({ type, activeOnly });
};

const sanitizeTemplateItems = (items) => {
  if (!Array.isArray(items)) return [];
  const validCategories = ['HR', 'IT', 'Finance', 'Admin', 'Manager', 'Employee'];
  const validAssignees = ['HR', 'EMPLOYEE', 'MANAGER'];
  return items
    .filter((it) => it && String(it.title || '').trim())
    .map((it) => ({
      title: String(it.title).trim(),
      description: String(it.description || '').trim(),
      category: validCategories.includes(it.category) ? it.category : 'HR',
      assigneeType: validAssignees.includes(it.assigneeType) ? it.assigneeType : 'HR',
      dueOffsetDays: Number.isFinite(Number(it.dueOffsetDays)) ? Number(it.dueOffsetDays) : 0,
      isRequired: it.isRequired !== false,
    }));
};

const createTemplate = async ({ name, type, description = '', isDefault = false, isActive = true, items = [] } = {}) => {
  await ensureDefaultTemplates();
  if (!name || !String(name).trim()) throw AppError.badRequest('Template name is required');
  if (!['onboarding', 'offboarding'].includes(type)) {
    throw AppError.badRequest('type must be onboarding or offboarding');
  }
  if (isDefault) await checklistTemplateRepo.clearDefaultsForType(type);

  return checklistTemplateRepo.create({
    name: String(name).trim(),
    type,
    description: String(description || '').trim(),
    isDefault: Boolean(isDefault),
    isActive: Boolean(isActive),
    items: sanitizeTemplateItems(items),
  });
};

const updateTemplate = async (id, payload = {}) => {
  await ensureDefaultTemplates();
  const tpl = await checklistTemplateRepo.findById(id);
  if (!tpl) throw AppError.notFound('Checklist template not found');

  if (payload.name !== undefined) {
    if (!String(payload.name || '').trim()) throw AppError.badRequest('Template name cannot be empty');
    tpl.name = String(payload.name).trim();
  }
  if (payload.description !== undefined) tpl.description = String(payload.description || '').trim();
  if (payload.isActive !== undefined) tpl.isActive = Boolean(payload.isActive);
  if (payload.isDefault !== undefined) {
    if (payload.isDefault) await checklistTemplateRepo.clearDefaultsForType(tpl.type);
    tpl.isDefault = Boolean(payload.isDefault);
  }
  if (payload.items !== undefined) {
    tpl.items = sanitizeTemplateItems(payload.items);
  }
  return tpl.save();
};

const deleteTemplate = async (id) => {
  const tpl = await checklistTemplateRepo.findById(id);
  if (!tpl) throw AppError.notFound('Checklist template not found');
  await checklistTemplateRepo.remove(id);
  return { deleted: true, id };
};

// --- Lifecycle Cases ---
const buildTasksFromTemplate = (template, anchorDate) => {
  const base = anchorDate ? new Date(anchorDate) : new Date();
  return (template?.items || []).map((item) => {
    const due = new Date(base.getTime());
    due.setUTCDate(due.getUTCDate() + (item.dueOffsetDays || 0));
    return {
      title: item.title,
      description: item.description || '',
      category: item.category || 'HR',
      assigneeType: item.assigneeType || 'HR',
      dueDate: due,
      isRequired: item.isRequired !== false,
      isCompleted: false,
    };
  });
};

const startOnboarding = async (employeeId, { templateId, startDate, targetDate } = {}, actorUserId = null) => {
  await ensureDefaultTemplates();
  const employee = await employeeRepo.findById(employeeId);
  if (!employee) throw AppError.notFound('Employee not found');

  const existing = await lifecycleRepo.findActiveByEmployeeAndType(employee._id, 'onboarding');
  if (existing) throw AppError.conflict('An onboarding workflow is already in progress for this employee');

  const template = templateId
    ? await checklistTemplateRepo.findById(templateId)
    : await checklistTemplateRepo.findDefaultByType('onboarding');

  const linkedUser = await userRepo.findByEmail(employee.email);
  const start = startDate ? new Date(startDate) : employee.joiningDate || new Date();
  const target = targetDate ? new Date(targetDate) : start;

  employee.employmentStatus = 'onboarding';
  await employee.save();

  const created = await lifecycleRepo.create({
    employee: employee._id,
    user: linkedUser ? linkedUser._id : null,
    template: template ? template._id : null,
    templateName: template ? template.name : 'Custom Onboarding',
    type: 'onboarding',
    status: 'in_progress',
    startDate: start,
    targetDate: target,
    tasks: buildTasksFromTemplate(template, start),
    startedBy: actorUserId,
  });

  return lifecycleRepo.findByIdPopulated(created._id);
};

const startOffboarding = async (
  employeeId,
  { templateId, lastWorkingDate, exitReason = '', exitNotes = '' } = {},
  actorUserId = null
) => {
  await ensureDefaultTemplates();
  if (!employeeId) throw AppError.badRequest('employeeId is required');
  const employee = await employeeRepo.findById(employeeId);
  if (!employee) throw AppError.notFound('Employee not found');
  if (employee.employmentStatus === 'offboarded') {
    throw AppError.badRequest('Employee is already offboarded');
  }

  const existing = await lifecycleRepo.findActiveByEmployeeAndType(employee._id, 'offboarding');
  if (existing) throw AppError.conflict('An offboarding workflow is already in progress for this employee');

  const parsedLastDay = lastWorkingDate ? new Date(lastWorkingDate) : new Date();
  if (Number.isNaN(parsedLastDay.getTime())) {
    throw AppError.badRequest('Invalid lastWorkingDate');
  }

  const template = templateId
    ? await checklistTemplateRepo.findById(templateId)
    : await checklistTemplateRepo.findDefaultByType('offboarding');

  const linkedUser = await userRepo.findByEmail(employee.email);

  employee.employmentStatus = 'notice_period';
  employee.lastWorkingDate = parsedLastDay;
  employee.exitReason = String(exitReason || '').trim();
  await employee.save();

  const created = await lifecycleRepo.create({
    employee: employee._id,
    user: linkedUser ? linkedUser._id : null,
    template: template ? template._id : null,
    templateName: template ? template.name : 'Custom Offboarding',
    type: 'offboarding',
    status: 'in_progress',
    startDate: new Date(),
    targetDate: parsedLastDay,
    exitReason: String(exitReason || '').trim(),
    exitNotes: String(exitNotes || '').trim(),
    tasks: buildTasksFromTemplate(template, parsedLastDay),
    startedBy: actorUserId,
  });

  return lifecycleRepo.findByIdPopulated(created._id);
};

const listCases = (filters = {}) => lifecycleRepo.findAll(filters);

const getMyCases = async (userId) => {
  const user = await userRepo.findById(userId);
  if (!user) throw AppError.unauthorized('User not found');
  const employee = await employeeRepo.findByEmail(user.email);
  const [cases, assets] = await Promise.all([
    lifecycleRepo.findByUserOrEmployee(user._id, employee?._id),
    employee ? assetRepo.findAssignedByEmployee(employee._id) : Promise.resolve([]),
  ]);
  return { cases, assets };
};

const getCaseById = async (caseId, userId, userPermissions = []) => {
  const doc = await lifecycleRepo.findByIdPopulated(caseId);
  if (!doc) throw AppError.notFound('Lifecycle case not found');
  const canManage = hasPermission(userPermissions, ['lifecycle.manage']);
  const isOwner = doc.user && doc.user._id.toString() === userId.toString();
  if (!canManage && !isOwner) {
    throw AppError.forbidden('You do not have permission to view this case');
  }
  const assignedAssets = await assetRepo.findAssignedByEmployee(doc.employee._id);
  return { lifecycleCase: doc, assignedAssets };
};

const addTaskToCase = async (caseId, { title, description = '', category = 'HR', assigneeType = 'HR', dueDate, isRequired = true } = {}) => {
  const doc = await lifecycleRepo.findById(caseId);
  if (!doc) throw AppError.notFound('Lifecycle case not found');
  if (doc.status !== 'in_progress') throw AppError.badRequest('Cannot add tasks to a closed case');
  if (!title || !String(title).trim()) throw AppError.badRequest('Task title is required');

  doc.tasks.push({
    title: String(title).trim(),
    description: String(description || '').trim(),
    category,
    assigneeType,
    dueDate: dueDate ? new Date(dueDate) : null,
    isRequired: Boolean(isRequired),
    isCompleted: false,
  });

  await doc.save();
  return lifecycleRepo.findByIdPopulated(doc._id);
};

const toggleTask = async (caseId, taskId, { isCompleted, notes } = {}, actorUserId, actorPermissions = []) => {
  const doc = await lifecycleRepo.findById(caseId);
  if (!doc) throw AppError.notFound('Lifecycle case not found');
  if (doc.status !== 'in_progress') throw AppError.badRequest('Cannot modify tasks on a closed case');

  const task = doc.tasks.id(taskId);
  if (!task) throw AppError.notFound('Task not found');

  const canManage = hasPermission(actorPermissions, ['lifecycle.manage']);
  const isOwner = doc.user && doc.user.toString() === actorUserId.toString();
  if (!canManage && !(isOwner && task.assigneeType === 'EMPLOYEE')) {
    throw AppError.forbidden('You can only update employee-assigned tasks on your own checklist');
  }

  if (isCompleted !== undefined) {
    task.isCompleted = Boolean(isCompleted);
    task.completedAt = task.isCompleted ? new Date() : null;
    task.completedBy = task.isCompleted ? actorUserId : null;
  }
  if (notes !== undefined) {
    task.notes = String(notes || '').trim();
  }

  await doc.save();
  return lifecycleRepo.findByIdPopulated(doc._id);
};

const getSettlementPreview = async (caseId) => {
  const doc = await lifecycleRepo.findByIdPopulated(caseId);
  if (!doc) throw AppError.notFound('Lifecycle case not found');
  if (doc.type !== 'offboarding') {
    throw AppError.badRequest('Full & Final settlement preview is only available for offboarding cases');
  }

  const employee = doc.employee;
  const [settings, leaveTypes, assignedAssets] = await Promise.all([
    settingsService.getSettings(),
    leaveTypeService.listLeaveTypes({ activeOnly: false }),
    assetRepo.findAssignedByEmployee(employee._id),
  ]);

  const lastDate = doc.targetDate ? new Date(doc.targetDate) : new Date();
  const year = lastDate.getUTCFullYear();
  const monthIdx = lastDate.getUTCMonth();
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const weekendDays = Array.isArray(settings.weekendDays) ? settings.weekendDays : [0, 6];

  let workingDaysInMonth = 0;
  let workedCalendarDays = 0;
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dow = new Date(Date.UTC(year, monthIdx, d)).getUTCDay();
    if (!weekendDays.includes(dow)) {
      workingDaysInMonth += 1;
      if (d <= lastDate.getUTCDate()) workedCalendarDays += 1;
    }
  }

  const monthlySalary = employee.compensation?.monthlySalary || 0;
  const currency = employee.compensation?.currency || settings.defaultCurrency || 'INR';
  const dailyRate = workingDaysInMonth > 0 ? monthlySalary / workingDaysInMonth : 0;
  const standardHours = (settings.standardWorkMinutesPerDay || 480) / 60;
  const hourlyRate =
    employee.compensation?.hourlyRate > 0
      ? employee.compensation.hourlyRate
      : standardHours > 0
        ? dailyRate / standardHours
        : 0;

  const proratedSalary = round2(dailyRate * workedCalendarDays);

  // Paid leave encashment from dynamic LeaveType.isPaid
  const leaveEncashmentBreakdown = [];
  let totalLeaveEncashment = 0;
  for (const lt of leaveTypes) {
    if (!lt.isPaid) continue;
    const balance =
      employee.leaveBalances && typeof employee.leaveBalances.get === 'function'
        ? Number(employee.leaveBalances.get(lt.code) ?? 0)
        : Number(employee.leaveBalances?.[lt.code] ?? 0);
    if (balance > 0) {
      const amount = round2(balance * dailyRate);
      leaveEncashmentBreakdown.push({ code: lt.code, label: lt.label, balance, amount });
      totalLeaveEncashment += amount;
    }
  }
  totalLeaveEncashment = round2(totalLeaveEncashment);

  // Approved unlocked overtime in final month
  const allOt = await overtimeRepo.findAll({ month: monthKey, status: 'approved', employeeId: employee._id });
  const unlockedOt = allOt.filter((o) => !o.isLocked);
  let otPay = 0;
  let otHours = 0;
  for (const ot of unlockedOt) {
    otHours += ot.overtimeHours || 0;
    otPay += (ot.overtimeHours || 0) * hourlyRate * (ot.rateMultiplier || settings.defaultOtMultiplier || 1.5);
  }
  otHours = round2(otHours);
  otPay = round2(otPay);

  const estimatedTotalPay = round2(proratedSalary + totalLeaveEncashment + otPay);
  const warnings = [];
  if (assignedAssets.length > 0) {
    warnings.push(`${assignedAssets.length} company asset(s) are still assigned and must be returned before finalizing.`);
  }
  const incompleteRequired = doc.tasks.filter((t) => t.isRequired && !t.isCompleted).length;
  if (incompleteRequired > 0) {
    warnings.push(`${incompleteRequired} required offboarding task(s) are still incomplete.`);
  }

  return {
    month: monthKey,
    lastWorkingDate: lastDate.toISOString().slice(0, 10),
    currency,
    monthlySalary,
    dailyRate: round2(dailyRate),
    hourlyRate: round2(hourlyRate),
    workingDaysInMonth,
    payableWorkingDays: workedCalendarDays,
    proratedSalary,
    leaveEncashmentBreakdown,
    totalLeaveEncashment,
    pendingOtHours: otHours,
    pendingOtPay: otPay,
    estimatedTotalPay,
    unreturnedAssets: assignedAssets,
    warnings,
  };
};

const completeCase = async (caseId, actorUserId, { forceComplete = false } = {}) => {
  const doc = await lifecycleRepo.findById(caseId);
  if (!doc) throw AppError.notFound('Lifecycle case not found');
  if (doc.status !== 'in_progress') throw AppError.badRequest('Lifecycle case is already closed');

  const incompleteRequired = doc.tasks.filter((t) => t.isRequired && !t.isCompleted);
  if (incompleteRequired.length > 0 && !forceComplete) {
    throw AppError.badRequest(
      `Complete all ${incompleteRequired.length} required task(s) before finishing this ${doc.type}`
    );
  }

  const employee = await employeeRepo.findById(doc.employee);
  if (!employee) throw AppError.notFound('Employee not found');

  if (doc.type === 'onboarding') {
    employee.employmentStatus = 'active';
    await employee.save();
  } else if (doc.type === 'offboarding') {
    const unreturnedCount = await assetRepo.countAssignedByEmployee(employee._id);
    if (unreturnedCount > 0 && !forceComplete) {
      throw AppError.badRequest(
        `Cannot complete offboarding: ${unreturnedCount} company asset(s) have not been returned yet`
      );
    }

    employee.employmentStatus = 'offboarded';
    await employee.save();

    // Auto-deactivate linked user login account
    const linkedUser = doc.user ? await userRepo.findById(doc.user) : await userRepo.findByEmail(employee.email);
    if (linkedUser && linkedUser._id.toString() !== actorUserId.toString()) {
      linkedUser.isActive = false;
      linkedUser.deactivatedAt = new Date();
      await linkedUser.save();
      doc.userDeactivated = true;
    }
  }

  doc.status = 'completed';
  doc.completedAt = new Date();
  doc.completedBy = actorUserId;
  await doc.save();

  return lifecycleRepo.findByIdPopulated(doc._id);
};

const cancelCase = async (caseId) => {
  const doc = await lifecycleRepo.findById(caseId);
  if (!doc) throw AppError.notFound('Lifecycle case not found');
  if (doc.status !== 'in_progress') throw AppError.badRequest('Only in-progress cases can be cancelled');

  doc.status = 'cancelled';
  await doc.save();

  if (doc.type === 'offboarding') {
    const employee = await employeeRepo.findById(doc.employee);
    if (employee && employee.employmentStatus === 'notice_period') {
      employee.employmentStatus = 'active';
      employee.lastWorkingDate = null;
      employee.exitReason = '';
      await employee.save();
    }
  }

  return lifecycleRepo.findByIdPopulated(doc._id);
};

module.exports = {
  ensureDefaultTemplates,
  listTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  startOnboarding,
  startOffboarding,
  listCases,
  getMyCases,
  getCaseById,
  addTaskToCase,
  toggleTask,
  getSettlementPreview,
  completeCase,
  cancelCase,
};
