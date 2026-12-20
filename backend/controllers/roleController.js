const roleService = require('../services/roleService');
const permissionService = require('../services/permissionService');

const getCatalog = async (req, res, next) => {
  try {
    const permissions = await roleService.getCatalog();
    return res.status(200).json({ data: permissions });
  } catch (err) {
    return next(err);
  }
};

const createPermission = async (req, res, next) => {
  try {
    const permission = await permissionService.createPermission(req.body || {});
    return res.status(201).json({ data: permission });
  } catch (err) {
    return next(err);
  }
};

const updatePermission = async (req, res, next) => {
  try {
    const permission = await permissionService.updatePermission(req.params.id, req.body || {});
    return res.status(200).json({ data: permission });
  } catch (err) {
    return next(err);
  }
};

const deletePermission = async (req, res, next) => {
  try {
    const result = await permissionService.deletePermission(req.params.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const listRoles = async (req, res, next) => {
  try {
    const roles = await roleService.listRoles();
    return res.status(200).json({ data: roles });
  } catch (err) {
    return next(err);
  }
};

const createRole = async (req, res, next) => {
  try {
    const role = await roleService.createRole(req.body || {});
    return res.status(201).json({ data: role });
  } catch (err) {
    return next(err);
  }
};

const updateRole = async (req, res, next) => {
  try {
    const role = await roleService.updateRole(req.params.id, req.body || {});
    return res.status(200).json({ data: role });
  } catch (err) {
    return next(err);
  }
};

const deleteRole = async (req, res, next) => {
  try {
    const result = await roleService.deleteRole(req.params.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCatalog,
  createPermission,
  updatePermission,
  deletePermission,
  listRoles,
  createRole,
  updateRole,
  deleteRole,
};
