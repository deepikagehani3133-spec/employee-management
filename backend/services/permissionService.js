const permissionRepo = require('../repositories/permissionRepository');
const Role = require('../models/Role');
const { PERMISSION_CATALOG } = require('../config/permissions');
const AppError = require('../utils/AppError');

const KEY_REGEX = /^[a-z][a-z0-9_.-]{1,63}$/;

const ensureDefaultPermissions = async () => {
  const existingKeys = new Set(await permissionRepo.findAllKeys());
  const missing = PERMISSION_CATALOG.filter((p) => !existingKeys.has(p.key)).map((p) => ({
    key: p.key,
    group: p.group,
    label: p.label,
    description: p.description || '',
    isSystem: true,
  }));
  if (missing.length > 0) {
    await permissionRepo.insertMany(missing);
  }
};

const listPermissions = async () => {
  await ensureDefaultPermissions();
  return permissionRepo.findAll();
};

const getAllPermissionKeys = async () => {
  await ensureDefaultPermissions();
  return permissionRepo.findAllKeys();
};

const createPermission = async ({ key, group, label, description = '' } = {}) => {
  await ensureDefaultPermissions();
  const normalizedKey = String(key || '').toLowerCase().trim();
  if (!KEY_REGEX.test(normalizedKey)) {
    throw AppError.badRequest('key must be 2-64 lowercase letters, numbers, dots, underscores, or hyphens');
  }
  if (!group || typeof group !== 'string' || !group.trim()) {
    throw AppError.badRequest('group is required');
  }
  if (!label || typeof label !== 'string' || !label.trim()) {
    throw AppError.badRequest('label is required');
  }
  const existing = await permissionRepo.findByKey(normalizedKey);
  if (existing) {
    throw AppError.conflict(`Permission "${normalizedKey}" already exists`);
  }

  return permissionRepo.create({
    key: normalizedKey,
    group: group.trim(),
    label: label.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    isSystem: false,
  });
};

const updatePermission = async (id, { group, label, description } = {}) => {
  await ensureDefaultPermissions();
  const perm = await permissionRepo.findById(id);
  if (!perm) {
    throw AppError.notFound('Permission not found');
  }
  if (group !== undefined) {
    if (!group || typeof group !== 'string' || !group.trim()) {
      throw AppError.badRequest('group cannot be empty');
    }
    perm.group = group.trim();
  }
  if (label !== undefined) {
    if (!label || typeof label !== 'string' || !label.trim()) {
      throw AppError.badRequest('label cannot be empty');
    }
    perm.label = label.trim();
  }
  if (description !== undefined) {
    perm.description = typeof description === 'string' ? description.trim() : '';
  }
  return perm.save();
};

const deletePermission = async (id) => {
  await ensureDefaultPermissions();
  const perm = await permissionRepo.findById(id);
  if (!perm) {
    throw AppError.notFound('Permission not found');
  }
  if (perm.isSystem) {
    throw AppError.badRequest(`System permission "${perm.key}" cannot be deleted`);
  }
  await Role.updateMany({}, { $pull: { permissions: perm.key } });
  await permissionRepo.remove(id);
  return { deleted: true, id, key: perm.key };
};

module.exports = {
  ensureDefaultPermissions,
  listPermissions,
  getAllPermissionKeys,
  createPermission,
  updatePermission,
  deletePermission,
};
