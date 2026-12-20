const leaveService = require('../services/leaveService');

const requestLeave = async (req, res, next) => {
  try {
    const leave = await leaveService.requestLeave(
      req.user.id,
      req.body,
      req.user.role,
      req.user.permissions
    );
    return res.status(201).json({ data: leave });
  } catch (err) {
    return next(err);
  }
};

const getMyLeaves = async (req, res, next) => {
  try {
    const leaves = await leaveService.getLeavesByUser(req.user.id);
    return res.status(200).json({ data: leaves });
  } catch (err) {
    return next(err);
  }
};

const getMyBalances = async (req, res, next) => {
  try {
    const balances = await leaveService.getMyBalances(req.user.id);
    return res.status(200).json({ data: balances });
  } catch (err) {
    return next(err);
  }
};

const getEmployeeBalances = async (req, res, next) => {
  try {
    const balances = await leaveService.getEmployeeBalances(req.params.employeeId);
    return res.status(200).json({ data: balances });
  } catch (err) {
    return next(err);
  }
};

const adjustBalance = async (req, res, next) => {
  try {
    const result = await leaveService.adjustBalance(req.user.id, req.body || {});
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const grantAnnualQuota = async (req, res, next) => {
  try {
    const result = await leaveService.grantAnnualQuota(req.user.id, req.body || {});
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const getBalanceHistory = async (req, res, next) => {
  try {
    const history = await leaveService.getBalanceHistory({
      employeeId: req.query.employeeId,
      leaveTypeCode: req.query.leaveTypeCode,
      limit: req.query.limit,
    });
    return res.status(200).json({ data: history });
  } catch (err) {
    return next(err);
  }
};

const getAllLeaves = async (req, res, next) => {
  try {
    const leaves = await leaveService.getAllLeaves();
    return res.status(200).json({ data: leaves });
  } catch (err) {
    return next(err);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res
        .status(400)
        .json({ error: { code: 'BAD_REQUEST', message: 'Status must be approved or rejected' } });
    }
    const leave = await leaveService.updateLeaveStatus(req.params.id, status, req.user.id);
    return res.status(200).json({ data: leave });
  } catch (err) {
    return next(err);
  }
};

const cancelLeave = async (req, res, next) => {
  try {
    const leave = await leaveService.cancelLeave(
      req.user.id,
      req.params.id,
      req.user.role,
      req.user.permissions
    );
    return res.status(200).json({ data: leave });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  requestLeave,
  getMyLeaves,
  getMyBalances,
  getEmployeeBalances,
  adjustBalance,
  grantAnnualQuota,
  getBalanceHistory,
  getAllLeaves,
  updateStatus,
  cancelLeave,
};
