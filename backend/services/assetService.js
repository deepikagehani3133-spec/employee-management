const assetRepo = require('../repositories/assetRepository');
const employeeRepo = require('../repositories/employeeRepository');
const userRepo = require('../repositories/userRepository');
const AppError = require('../utils/AppError');

const VALID_CATEGORIES = ['laptop', 'phone', 'id_card', 'access_key', 'monitor', 'other'];
const VALID_CONDITIONS = ['new', 'good', 'fair', 'damaged'];
const VALID_STATUSES = ['available', 'assigned', 'returned', 'retired'];

const listAssets = (filters = {}) => assetRepo.findAll(filters);

const getMyAssets = async (userId) => {
  const user = await userRepo.findById(userId);
  if (!user) throw AppError.unauthorized('User not found');
  const employee = await employeeRepo.findByEmail(user.email);
  if (!employee) return [];
  return assetRepo.findAssignedByEmployee(employee._id);
};

const createAsset = async ({ assetTag, name, category = 'other', serialNumber = '', condition = 'good', notes = '' } = {}) => {
  const tag = String(assetTag || '').toUpperCase().trim();
  if (!tag) throw AppError.badRequest('assetTag is required');
  if (!name || typeof name !== 'string' || !name.trim()) throw AppError.badRequest('name is required');
  if (!VALID_CATEGORIES.includes(category)) {
    throw AppError.badRequest(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }
  if (!VALID_CONDITIONS.includes(condition)) {
    throw AppError.badRequest(`condition must be one of: ${VALID_CONDITIONS.join(', ')}`);
  }
  const existing = await assetRepo.findByTag(tag);
  if (existing) throw AppError.conflict(`Asset tag "${tag}" already exists`);

  return assetRepo.create({
    assetTag: tag,
    name: name.trim(),
    category,
    serialNumber: typeof serialNumber === 'string' ? serialNumber.trim() : '',
    condition,
    status: 'available',
    notes: typeof notes === 'string' ? notes.trim() : '',
  });
};

const updateAsset = async (id, payload = {}) => {
  const asset = await assetRepo.findById(id);
  if (!asset) throw AppError.notFound('Asset not found');

  if (payload.name !== undefined) {
    if (!payload.name || !String(payload.name).trim()) throw AppError.badRequest('name cannot be empty');
    asset.name = String(payload.name).trim();
  }
  if (payload.category !== undefined) {
    if (!VALID_CATEGORIES.includes(payload.category)) {
      throw AppError.badRequest(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
    }
    asset.category = payload.category;
  }
  if (payload.condition !== undefined) {
    if (!VALID_CONDITIONS.includes(payload.condition)) {
      throw AppError.badRequest(`condition must be one of: ${VALID_CONDITIONS.join(', ')}`);
    }
    asset.condition = payload.condition;
  }
  if (payload.status !== undefined) {
    if (!VALID_STATUSES.includes(payload.status)) {
      throw AppError.badRequest(`status must be one of: ${VALID_STATUSES.join(', ')}`);
    }
    if (payload.status === 'retired' && asset.status === 'assigned') {
      throw AppError.badRequest('Return the asset before retiring it');
    }
    asset.status = payload.status;
  }
  if (payload.serialNumber !== undefined) asset.serialNumber = String(payload.serialNumber || '').trim();
  if (payload.notes !== undefined) asset.notes = String(payload.notes || '').trim();

  await asset.save();
  return assetRepo.findByIdPopulated(asset._id);
};

const assignAsset = async (id, { employeeId, notes } = {}) => {
  if (!employeeId) throw AppError.badRequest('employeeId is required');
  const [asset, employee] = await Promise.all([assetRepo.findById(id), employeeRepo.findById(employeeId)]);
  if (!asset) throw AppError.notFound('Asset not found');
  if (!employee) throw AppError.notFound('Employee not found');
  if (asset.status === 'assigned') {
    throw AppError.badRequest(`Asset ${asset.assetTag} is already assigned`);
  }
  if (asset.status === 'retired') {
    throw AppError.badRequest(`Asset ${asset.assetTag} is retired and cannot be assigned`);
  }

  asset.assignedTo = employee._id;
  asset.assignedAt = new Date();
  asset.returnedAt = null;
  asset.returnCondition = '';
  asset.status = 'assigned';
  if (typeof notes === 'string' && notes.trim()) asset.notes = notes.trim();

  await asset.save();
  return assetRepo.findByIdPopulated(asset._id);
};

const returnAsset = async (id, { returnCondition = 'good', notes, markAvailable = true } = {}) => {
  const asset = await assetRepo.findById(id);
  if (!asset) throw AppError.notFound('Asset not found');
  if (asset.status !== 'assigned') {
    throw AppError.badRequest('Only assigned assets can be marked as returned');
  }
  if (!VALID_CONDITIONS.includes(returnCondition)) {
    throw AppError.badRequest(`returnCondition must be one of: ${VALID_CONDITIONS.join(', ')}`);
  }

  asset.assignedTo = null;
  asset.returnedAt = new Date();
  asset.returnCondition = returnCondition;
  asset.condition = returnCondition;
  asset.status = markAvailable ? 'available' : 'returned';
  if (typeof notes === 'string' && notes.trim()) asset.notes = notes.trim();

  await asset.save();
  return assetRepo.findByIdPopulated(asset._id);
};

const deleteAsset = async (id) => {
  const asset = await assetRepo.findById(id);
  if (!asset) throw AppError.notFound('Asset not found');
  if (asset.status === 'assigned') {
    throw AppError.badRequest('Cannot delete an assigned asset. Mark it as returned first.');
  }
  await assetRepo.remove(id);
  return { deleted: true, id };
};

module.exports = {
  listAssets,
  getMyAssets,
  createAsset,
  updateAsset,
  assignAsset,
  returnAsset,
  deleteAsset,
};
