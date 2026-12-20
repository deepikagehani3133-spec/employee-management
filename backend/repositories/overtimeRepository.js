const Overtime = require('../models/Overtime');

const create = (data) => Overtime.create(data);

const findById = (id) => Overtime.findById(id);

const findByIdPopulated = (id) =>
  Overtime.findById(id)
    .populate('employee')
    .populate('user', 'name email role')
    .populate('attendance')
    .populate('reviewedBy', 'name email role');

const findByAttendance = (attendanceId) => Overtime.findOne({ attendance: attendanceId });

const findByUserId = (userId, month) => {
  const filter = { user: userId };
  if (month) {
    filter.month = month;
  }
  return Overtime.find(filter)
    .populate('employee')
    .populate('attendance')
    .populate('reviewedBy', 'name email role')
    .sort({ date: -1, createdAt: -1 });
};

const findAll = ({ month, status, employeeId } = {}) => {
  const filter = {};
  if (month) {
    filter.month = month;
  }
  if (status) {
    filter.status = status;
  }
  if (employeeId) {
    filter.employee = employeeId;
  }
  return Overtime.find(filter)
    .populate('employee')
    .populate('user', 'name email role')
    .populate('attendance')
    .populate('reviewedBy', 'name email role')
    .sort({ date: -1, createdAt: -1 });
};

const findByMonth = (month) => Overtime.find({ month });

const deleteByAttendance = (attendanceId) => Overtime.deleteOne({ attendance: attendanceId });

const lockMany = (ids, payrollRunId) =>
  Overtime.updateMany(
    { _id: { $in: ids } },
    { $set: { isLocked: true, payrollRun: payrollRunId } }
  );

module.exports = {
  create,
  findById,
  findByIdPopulated,
  findByAttendance,
  findByUserId,
  findAll,
  findByMonth,
  deleteByAttendance,
  lockMany,
};
