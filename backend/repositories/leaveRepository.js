const Leave = require('../models/Leave');

const create = async (leaveData) => {
  return Leave.create(leaveData);
};

const findById = async (id) => {
  return Leave.findById(id);
};

const findByEmployeeAndDateRange = async (employeeId, startDate, endDate) => {
  return Leave.find({
    employee: employeeId,
    $or: [
      { startDate: { $lte: endDate, $gte: startDate } }, // Existing leave starts within new range
      { endDate: { $gte: startDate, $lte: endDate } },   // Existing leave ends within new range
      { startDate: { $lte: startDate }, endDate: { $gte: endDate } }, // Existing leave fully contains new range
      { startDate: { $gte: startDate }, endDate: { $lte: endDate } }  // New leave fully contains existing range
    ]
  });
};

const findByUserId = async (userId) => {
  return Leave.find({ user: userId }).populate('employee').sort({ createdAt: -1 });
};

const findAll = async () => {
  return Leave.find({}).populate('employee').populate('user').sort({ createdAt: -1 });
};

const updateStatus = async (id, status) => {
  return Leave.findByIdAndUpdate(id, { status }, { new: true });
};

const findApprovedByEmployeeAndDateRange = async (employeeId, startDate, endDate) => {
  return Leave.find({
    employee: employeeId,
    status: 'approved',
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  });
};

module.exports = {
  create,
  findById,
  findByEmployeeAndDateRange,
  findApprovedByEmployeeAndDateRange,
  findByUserId,
  findAll,
  updateStatus,
};
