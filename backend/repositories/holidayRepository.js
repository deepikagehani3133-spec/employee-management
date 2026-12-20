const Holiday = require('../models/Holiday');

const findAll = ({ year, month } = {}) => {
  const filter = {};
  if (year) {
    filter.year = Number(year);
  }
  if (month) {
    filter.date = { $regex: `^${month}-` };
  }
  return Holiday.find(filter).sort({ date: 1 });
};

const findById = (id) => Holiday.findById(id);

const findByDate = (date) => Holiday.findOne({ date });

const findByMonth = (month) => Holiday.find({ date: { $regex: `^${month}-` } }).sort({ date: 1 });

const create = (data) => Holiday.create(data);

const remove = (id) => Holiday.findByIdAndDelete(id);

module.exports = {
  findAll,
  findById,
  findByDate,
  findByMonth,
  create,
  remove,
};
