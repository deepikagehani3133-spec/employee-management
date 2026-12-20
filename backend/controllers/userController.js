const roleService = require('../services/roleService');

const listUsers = async (req, res, next) => {
  try {
    const users = await roleService.listUsers();
    return res.status(200).json({ data: users });
  } catch (err) {
    return next(err);
  }
};

const assignRole = async (req, res, next) => {
  try {
    const user = await roleService.assignUserRole(req.user.id, req.params.id, req.body || {});
    return res.status(200).json({ data: user });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listUsers,
  assignRole,
};
