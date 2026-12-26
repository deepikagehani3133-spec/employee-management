const ChecklistTemplate = require('../models/ChecklistTemplate');

const count = () => ChecklistTemplate.countDocuments();

const findAll = ({ type, activeOnly = false } = {}) => {
  const filter = {};
  if (type) filter.type = type;
  if (activeOnly) filter.isActive = true;
  return ChecklistTemplate.find(filter).sort({ type: 1, isDefault: -1, name: 1 });
};

const findById = (id) => ChecklistTemplate.findById(id);

const findDefaultByType = (type) => ChecklistTemplate.findOne({ type, isDefault: true, isActive: true });

const create = (data) => ChecklistTemplate.create(data);

const insertMany = (docs) => ChecklistTemplate.insertMany(docs);

const clearDefaultsForType = (type) => ChecklistTemplate.updateMany({ type }, { $set: { isDefault: false } });

const remove = (id) => ChecklistTemplate.findByIdAndDelete(id);

module.exports = {
  count,
  findAll,
  findById,
  findDefaultByType,
  create,
  insertMany,
  clearDefaultsForType,
  remove,
};
