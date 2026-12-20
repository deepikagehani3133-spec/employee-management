const LeaveBalanceAdjustment = require('../models/LeaveBalanceAdjustment');

const create = (data) => LeaveBalanceAdjustment.create(data);

const insertMany = (docs) => LeaveBalanceAdjustment.insertMany(docs);

const findAll = ({ employeeId, leaveTypeCode, limit = 100 } = {}) => {
  const filter = {};
  if (employeeId) {
    filter.employee = employeeId;
  }
  if (leaveTypeCode) {
    filter.leaveTypeCode = String(leaveTypeCode).toLowerCase().trim();
  }
  const safeLimit = Math.min(500, Math.max(1, Number.parseInt(limit, 10) || 100));
  return LeaveBalanceAdjustment.find(filter)
    .populate('employee', 'name email position')
    .populate('adjustedBy', 'name email role')
    .sort({ createdAt: -1 })
    .limit(safeLimit);
};

module.exports = {
  create,
  insertMany,
  findAll,
};
