const roleService = require('../services/roleService');

const getCatalog = (req, res) => {
  return res.status(200).json({ data: roleService.getCatalog() });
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
  listRoles,
  createRole,
  updateRole,
  deleteRole,
};
