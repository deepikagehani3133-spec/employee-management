const LeaveType = require('../models/LeaveType');

const count = () => LeaveType.countDocuments();

const findAll = ({ activeOnly = false } = {}) => {
  const filter = activeOnly ? { isActive: true } : {};
  return LeaveType.find(filter).sort({ isActive: -1, label: 1 });
};

const findById = (id) => LeaveType.findById(id);

const findByCode = (code) => LeaveType.findOne({ code: String(code || '').toLowerCase().trim() });

const create = (data) => LeaveType.create(data);

const insertMany = (docs) => LeaveType.insertMany(docs);

const remove = (id) => LeaveType.findByIdAndDelete(id);

module.exports = {
  count,
  findAll,
  findById,
  findByCode,
  create,
  insertMany,
  remove,
};
