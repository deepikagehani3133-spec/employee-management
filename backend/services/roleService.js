const roleRepo = require('../repositories/roleRepository');
const userRepo = require('../repositories/userRepository');
const permissionService = require('./permissionService');
const { DEFAULT_ROLES, DEFAULT_ROLE_MAP } = require('../config/permissions');
const AppError = require('../utils/AppError');

const ROLE_NAME_REGEX = /^[A-Z][A-Z0-9_]{1,39}$/;

const validatePermissions = async (permissions) => {
  if (!Array.isArray(permissions)) {
    throw AppError.badRequest('permissions must be an array of strings');
  }
  const unique = [...new Set(permissions.map((p) => String(p).trim().toLowerCase()).filter(Boolean))];
  const validKeys = await permissionService.getAllPermissionKeys();
  const invalid = unique.filter((p) => p !== '*' && !validKeys.includes(p));
  if (invalid.length > 0) {
    throw AppError.badRequest(`Invalid permission key(s): ${invalid.join(', ')}`);
  }
  return unique;
};

const ensureDefaultRoles = async () => {
  await permissionService.ensureDefaultPermissions();
  for (const def of DEFAULT_ROLES) {
    const existing = await roleRepo.findByName(def.name);
    if (!existing) {
      await roleRepo.create(def);
    }
  }
};

const getPermissionsForRole = async (roleName) => {
  const normalized = String(roleName || 'EMPLOYEE').toUpperCase().trim();
  const roleDoc = await roleRepo.findByName(normalized);
  if (roleDoc) {
    return roleDoc.permissions || [];
  }
  if (DEFAULT_ROLE_MAP.has(normalized)) {
    return DEFAULT_ROLE_MAP.get(normalized);
  }
  return [];
};

const getCatalog = () => permissionService.listPermissions();

const listRoles = async () => {
  await ensureDefaultRoles();
  const roles = await roleRepo.findAll();
  const counts = await Promise.all(roles.map((r) => userRepo.countByRole(r.name)));
  return roles.map((r, i) => ({
    ...r.toObject(),
    userCount: counts[i],
  }));
};

const createRole = async ({ name, label, description = '', permissions = [] } = {}) => {
  await ensureDefaultRoles();
  const normalizedName = String(name || '').toUpperCase().trim();
  if (!ROLE_NAME_REGEX.test(normalizedName)) {
    throw AppError.badRequest('role name must be 2-40 uppercase letters, numbers, or underscores');
  }
  if (!label || typeof label !== 'string' || !label.trim()) {
    throw AppError.badRequest('role label is required');
  }

  const existing = await roleRepo.findByName(normalizedName);
  if (existing) {
    throw AppError.conflict(`Role ${normalizedName} already exists`);
  }

  const cleanPerms = await validatePermissions(permissions);
  if (cleanPerms.includes('*')) {
    throw AppError.badRequest('Wildcard "*" permission is reserved for the ADMIN role');
  }

  return roleRepo.create({
    name: normalizedName,
    label: label.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    permissions: cleanPerms,
    isSystem: false,
  });
};

const updateRole = async (id, { label, description, permissions } = {}) => {
  await ensureDefaultRoles();
  const role = await roleRepo.findById(id);
  if (!role) {
    throw AppError.notFound('Role not found');
  }

  if (label !== undefined) {
    if (!label || typeof label !== 'string' || !label.trim()) {
      throw AppError.badRequest('role label cannot be empty');
    }
    role.label = label.trim();
  }

  if (description !== undefined) {
    role.description = typeof description === 'string' ? description.trim() : '';
  }

  if (permissions !== undefined) {
    const cleanPerms = await validatePermissions(permissions);
    if (role.name === 'ADMIN') {
      throw AppError.badRequest('ADMIN role permissions cannot be restricted to prevent lockout');
    }
    if (cleanPerms.includes('*')) {
      throw AppError.badRequest('Wildcard "*" permission is reserved for the ADMIN role');
    }
    role.permissions = cleanPerms;
  }

  return role.save();
};

const deleteRole = async (id) => {
  await ensureDefaultRoles();
  const role = await roleRepo.findById(id);
  if (!role) {
    throw AppError.notFound('Role not found');
  }
  if (role.isSystem) {
    throw AppError.badRequest(`System role ${role.name} cannot be deleted`);
  }
  const assignedCount = await userRepo.countByRole(role.name);
  if (assignedCount > 0) {
    throw AppError.badRequest(
      `Cannot delete role ${role.name}: ${assignedCount} user(s) are currently assigned to it`
    );
  }
  await roleRepo.remove(id);
  return { deleted: true, id };
};

const listUsers = () => userRepo.findAllPublic();

const assignUserRole = async (actorUserId, targetUserId, { role } = {}) => {
  await ensureDefaultRoles();
  const normalizedRole = String(role || '').toUpperCase().trim();
  if (!normalizedRole) {
    throw AppError.badRequest('role is required');
  }

  const roleDoc = await roleRepo.findByName(normalizedRole);
  if (!roleDoc) {
    throw AppError.badRequest(`Role ${normalizedRole} does not exist`);
  }

  const targetUser = await userRepo.findById(targetUserId);
  if (!targetUser) {
    throw AppError.notFound('User not found');
  }

  if (targetUser._id.toString() === actorUserId.toString() && targetUser.role === 'ADMIN' && normalizedRole !== 'ADMIN') {
    throw AppError.badRequest('You cannot remove your own ADMIN role');
  }

  return userRepo.updateRoleById(targetUserId, normalizedRole);
};

module.exports = {
  ensureDefaultRoles,
  getPermissionsForRole,
  getCatalog,
  listRoles,
  createRole,
  updateRole,
  deleteRole,
  listUsers,
  assignUserRole,
};
