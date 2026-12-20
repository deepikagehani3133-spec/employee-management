const Attendance = require('../models/Attendance');

const create = (data) => Attendance.create(data);

const findById = (id) => Attendance.findById(id);

const findByIdPopulated = (id) =>
  Attendance.findById(id)
    .populate('employee')
    .populate('user', 'name email role')
    .populate('verifiedBy', 'name email role')
    .populate('correctionRequest.reviewedBy', 'name email role');

const findByEmployeeAndDate = (employeeId, date) =>
  Attendance.findOne({ employee: employeeId, date });

const findByEmployeeAndMonth = (employeeId, month) =>
  Attendance.find({
    employee: employeeId,
    date: { $regex: `^${month}-` },
  }).sort({ date: 1 });

const findAll = ({ month, employeeId, verificationStatus, correctionStatus } = {}) => {
  const filter = {};
  if (month) {
    filter.date = { $regex: `^${month}-` };
  }
  if (employeeId) {
    filter.employee = employeeId;
  }
  if (verificationStatus) {
    filter.verificationStatus = verificationStatus;
  }
  if (correctionStatus) {
    filter['correctionRequest.status'] = correctionStatus;
  }

  return Attendance.find(filter)
    .populate('employee')
    .populate('user', 'name email role')
    .populate('verifiedBy', 'name email role')
    .populate('correctionRequest.reviewedBy', 'name email role')
    .sort({ date: -1, createdAt: -1 });
};

const findByMonth = (month) =>
  Attendance.find({
    date: { $regex: `^${month}-` },
  });

const lockMany = (ids, payrollRunId) =>
  Attendance.updateMany(
    { _id: { $in: ids } },
    { $set: { isLocked: true, payrollRun: payrollRunId } }
  );

module.exports = {
  create,
  findById,
  findByIdPopulated,
  findByEmployeeAndDate,
  findByEmployeeAndMonth,
  findAll,
  findByMonth,
  lockMany,
};
