const leaveTypeService = require('../services/leaveTypeService');

const list = async (req, res, next) => {
  try {
    const activeOnly = req.query.activeOnly === 'true';
    const leaveTypes = await leaveTypeService.listLeaveTypes({ activeOnly });
    return res.status(200).json({ data: leaveTypes });
  } catch (err) {
    return next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const leaveType = await leaveTypeService.createLeaveType(req.body || {});
    return res.status(201).json({ data: leaveType });
  } catch (err) {
    return next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const leaveType = await leaveTypeService.updateLeaveType(req.params.id, req.body || {});
    return res.status(200).json({ data: leaveType });
  } catch (err) {
    return next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    const result = await leaveTypeService.deleteLeaveType(req.params.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  list,
  create,
  update,
  remove,
};
