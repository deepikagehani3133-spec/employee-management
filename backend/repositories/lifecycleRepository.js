const LifecycleCase = require('../models/LifecycleCase');

const create = (data) => LifecycleCase.create(data);

const findById = (id) => LifecycleCase.findById(id);

const findByIdPopulated = (id) =>
  LifecycleCase.findById(id)
    .populate('employee')
    .populate('user', 'name email role isActive deactivatedAt')
    .populate('template', 'name type')
    .populate('startedBy', 'name email')
    .populate('completedBy', 'name email')
    .populate('tasks.completedBy', 'name email');

const findActiveByEmployeeAndType = (employeeId, type) =>
  LifecycleCase.findOne({ employee: employeeId, type, status: 'in_progress' });

const findByUserOrEmployee = (userId, employeeId) => {
  const conditions = [];
  if (userId) conditions.push({ user: userId });
  if (employeeId) conditions.push({ employee: employeeId });
  if (conditions.length === 0) return Promise.resolve([]);
  return LifecycleCase.find({ $or: conditions })
    .populate('employee')
    .populate('template', 'name type')
    .populate('tasks.completedBy', 'name email')
    .sort({ createdAt: -1 });
};

const findAll = ({ type, status, employeeId } = {}) => {
  const filter = {};
  if (type) filter.type = type;
  if (status) filter.status = status;
  if (employeeId) filter.employee = employeeId;
  return LifecycleCase.find(filter)
    .populate('employee')
    .populate('user', 'name email role isActive')
    .populate('template', 'name type')
    .populate('startedBy', 'name email')
    .populate('completedBy', 'name email')
    .sort({ createdAt: -1 });
};

module.exports = {
  create,
  findById,
  findByIdPopulated,
  findActiveByEmployeeAndType,
  findByUserOrEmployee,
  findAll,
};
