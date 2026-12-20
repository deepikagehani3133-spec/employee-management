// Thin data-access layer. Phase 1 kept the same queries; Phase 2 adds
// pagination — `findAll` now takes `{ page, limit }` and there's a separate
// `count` for the total. Page/limit clamping lives in the service, not here,
// so the repository stays a thin wrapper around Mongoose.
const Employee = require('../models/Employee');

const findAll = ({ page = 1, limit = 20 } = {}) =>
  Employee.find().sort({ _id: 1 }).skip((page - 1) * limit).limit(limit);

const findAllUnpaginated = () => Employee.find().sort({ name: 1 });

const count = () => Employee.countDocuments();

const findById = (id) => Employee.findById(id);

const findByEmail = (email) => Employee.findOne({ email });

const create = (data) => Employee.create(data);

const update = (id, data) => Employee.findByIdAndUpdate(id, data, { new: true, runValidators: true });

const remove = (id) => Employee.findByIdAndDelete(id);

module.exports = { findAll, findAllUnpaginated, count, findById, findByEmail, create, update, remove };