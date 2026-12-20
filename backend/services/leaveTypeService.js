const leaveTypeRepo = require('../repositories/leaveTypeRepository');
const Leave = require('../models/Leave');
const AppError = require('../utils/AppError');

const CODE_REGEX = /^[a-z][a-z0-9_-]{1,31}$/;
const ALLOWED_COLORS = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark'];

const DEFAULT_LEAVE_TYPES = [
  {
    code: 'vacation',
    label: 'Vacation',
    description: 'Paid annual vacation leave.',
    color: 'primary',
    defaultAnnualQuota: 15,
    isPaid: true,
    isActive: true,
    allowCarryForward: true,
    maxDaysPerRequest: 0,
  },
  {
    code: 'sick',
    label: 'Sick Leave',
    description: 'Paid medical or recovery leave.',
    color: 'danger',
    defaultAnnualQuota: 10,
    isPaid: true,
    isActive: true,
    allowCarryForward: false,
    maxDaysPerRequest: 0,
  },
  {
    code: 'personal',
    label: 'Personal Leave',
    description: 'Paid personal time off.',
    color: 'info',
    defaultAnnualQuota: 5,
    isPaid: true,
    isActive: true,
    allowCarryForward: false,
    maxDaysPerRequest: 0,
  },
];

const ensureDefaultLeaveTypes = async () => {
  const existingCount = await leaveTypeRepo.count();
  if (existingCount === 0) {
    await leaveTypeRepo.insertMany(DEFAULT_LEAVE_TYPES);
  }
};

const listLeaveTypes = async ({ activeOnly = false } = {}) => {
  await ensureDefaultLeaveTypes();
  return leaveTypeRepo.findAll({ activeOnly });
};

const getLeaveTypeByCode = async (code) => {
  await ensureDefaultLeaveTypes();
  return leaveTypeRepo.findByCode(code);
};

const createLeaveType = async ({
  code,
  label,
  description = '',
  color = 'primary',
  defaultAnnualQuota = 0,
  isPaid = true,
  isActive = true,
  allowCarryForward = false,
  maxDaysPerRequest = 0,
} = {}) => {
  await ensureDefaultLeaveTypes();
  const normalizedCode = String(code || '').toLowerCase().trim();
  if (!CODE_REGEX.test(normalizedCode)) {
    throw AppError.badRequest('code must be 2-32 lowercase letters, numbers, hyphens, or underscores');
  }
  if (!label || typeof label !== 'string' || !label.trim()) {
    throw AppError.badRequest('label is required');
  }
  if (!ALLOWED_COLORS.includes(color)) {
    throw AppError.badRequest(`color must be one of: ${ALLOWED_COLORS.join(', ')}`);
  }
  const quota = Number(defaultAnnualQuota);
  if (Number.isNaN(quota) || quota < 0) {
    throw AppError.badRequest('defaultAnnualQuota must be a non-negative number');
  }
  const maxDays = Number(maxDaysPerRequest);
  if (Number.isNaN(maxDays) || maxDays < 0) {
    throw AppError.badRequest('maxDaysPerRequest must be a non-negative number');
  }

  const existing = await leaveTypeRepo.findByCode(normalizedCode);
  if (existing) {
    throw AppError.conflict(`Leave type "${normalizedCode}" already exists`);
  }

  return leaveTypeRepo.create({
    code: normalizedCode,
    label: label.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    color,
    defaultAnnualQuota: quota,
    isPaid: Boolean(isPaid),
    isActive: Boolean(isActive),
    allowCarryForward: Boolean(allowCarryForward),
    maxDaysPerRequest: maxDays,
  });
};

const updateLeaveType = async (id, payload = {}) => {
  await ensureDefaultLeaveTypes();
  const lt = await leaveTypeRepo.findById(id);
  if (!lt) {
    throw AppError.notFound('Leave type not found');
  }

  if (payload.label !== undefined) {
    if (!payload.label || typeof payload.label !== 'string' || !payload.label.trim()) {
      throw AppError.badRequest('label cannot be empty');
    }
    lt.label = payload.label.trim();
  }
  if (payload.description !== undefined) {
    lt.description = typeof payload.description === 'string' ? payload.description.trim() : '';
  }
  if (payload.color !== undefined) {
    if (!ALLOWED_COLORS.includes(payload.color)) {
      throw AppError.badRequest(`color must be one of: ${ALLOWED_COLORS.join(', ')}`);
    }
    lt.color = payload.color;
  }
  if (payload.defaultAnnualQuota !== undefined) {
    const quota = Number(payload.defaultAnnualQuota);
    if (Number.isNaN(quota) || quota < 0) {
      throw AppError.badRequest('defaultAnnualQuota must be a non-negative number');
    }
    lt.defaultAnnualQuota = quota;
  }
  if (payload.isPaid !== undefined) {
    lt.isPaid = Boolean(payload.isPaid);
  }
  if (payload.isActive !== undefined) {
    lt.isActive = Boolean(payload.isActive);
  }
  if (payload.allowCarryForward !== undefined) {
    lt.allowCarryForward = Boolean(payload.allowCarryForward);
  }
  if (payload.maxDaysPerRequest !== undefined) {
    const maxDays = Number(payload.maxDaysPerRequest);
    if (Number.isNaN(maxDays) || maxDays < 0) {
      throw AppError.badRequest('maxDaysPerRequest must be a non-negative number');
    }
    lt.maxDaysPerRequest = maxDays;
  }

  return lt.save();
};

const deleteLeaveType = async (id) => {
  await ensureDefaultLeaveTypes();
  const lt = await leaveTypeRepo.findById(id);
  if (!lt) {
    throw AppError.notFound('Leave type not found');
  }

  const usedCount = await Leave.countDocuments({ type: lt.code });
  if (usedCount > 0) {
    lt.isActive = false;
    await lt.save();
    return { deactivated: true, deleted: false, leaveType: lt };
  }

  await leaveTypeRepo.remove(id);
  return { deleted: true, deactivated: false, id };
};

module.exports = {
  DEFAULT_LEAVE_TYPES,
  ensureDefaultLeaveTypes,
  listLeaveTypes,
  getLeaveTypeByCode,
  createLeaveType,
  updateLeaveType,
  deleteLeaveType,
};
