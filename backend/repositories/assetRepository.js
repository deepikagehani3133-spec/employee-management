const Asset = require('../models/Asset');

const create = (data) => Asset.create(data);

const findById = (id) => Asset.findById(id);

const findByIdPopulated = (id) => Asset.findById(id).populate('assignedTo', 'name email position employmentStatus');

const findByTag = (assetTag) => Asset.findOne({ assetTag: String(assetTag || '').toUpperCase().trim() });

const findAll = ({ status, assignedTo, category } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (category) filter.category = category;
  return Asset.find(filter)
    .populate('assignedTo', 'name email position employmentStatus')
    .sort({ createdAt: -1 });
};

const findAssignedByEmployee = (employeeId) =>
  Asset.find({ assignedTo: employeeId, status: 'assigned' }).sort({ assignedAt: -1 });

const countAssignedByEmployee = (employeeId) =>
  Asset.countDocuments({ assignedTo: employeeId, status: 'assigned' });

const remove = (id) => Asset.findByIdAndDelete(id);

module.exports = {
  create,
  findById,
  findByIdPopulated,
  findByTag,
  findAll,
  findAssignedByEmployee,
  countAssignedByEmployee,
  remove,
};
