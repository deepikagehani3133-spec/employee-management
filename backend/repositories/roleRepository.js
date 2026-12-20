const Role = require('../models/Role');

const findAll = () => Role.find({}).sort({ isSystem: -1, name: 1 });

const findById = (id) => Role.findById(id);

const findByName = (name) => Role.findOne({ name: String(name || '').toUpperCase().trim() });

const create = (data) => Role.create(data);

const remove = (id) => Role.findByIdAndDelete(id);

module.exports = {
  findAll,
  findById,
  findByName,
  create,
  remove,
};
