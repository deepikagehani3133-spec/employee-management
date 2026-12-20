const overtimeService = require('../services/overtimeService');

const getMyOvertime = async (req, res, next) => {
  try {
    const result = await overtimeService.getMyOvertime(req.user.id, req.query.month);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const listOvertime = async (req, res, next) => {
  try {
    const records = await overtimeService.listOvertime({
      month: req.query.month,
      status: req.query.status,
      employeeId: req.query.employeeId,
    });
    return res.status(200).json({ data: records });
  } catch (err) {
    return next(err);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const record = await overtimeService.updateOvertimeStatus(
      req.user.id,
      req.params.id,
      req.body || {}
    );
    return res.status(200).json({ data: record });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getMyOvertime,
  listOvertime,
  updateStatus,
};
