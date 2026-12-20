// Thin data-access layer for users. Login needs the passwordHash field,
// which is `select: false` on the schema — so `findByEmailForLogin` is the
// only place that opts back in. Everything else uses `findByEmail`/`findById`,
// which return the safe public projection.
const User = require('../models/User');

const findByEmail = (email) => User.findOne({ email });

const findByEmailForLogin = (email) => User.findOne({ email }).select('+passwordHash');

const findById = (id) => User.findById(id);

const create = (data) => User.create(data);

const findAllPublic = () => User.find({}).select('name email role createdAt updatedAt').sort({ createdAt: -1 });

const updateRoleById = (id, role) =>
  User.findByIdAndUpdate(id, { role }, { new: true, runValidators: true }).select('name email role createdAt updatedAt');

const countByRole = (role) => User.countDocuments({ role });

module.exports = {
  findByEmail,
  findByEmailForLogin,
  findById,
  create,
  findAllPublic,
  updateRoleById,
  countByRole,
};