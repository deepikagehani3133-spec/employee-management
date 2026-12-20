const attendanceService = require('../services/attendanceService');

const checkIn = async (req, res, next) => {
  try {
    const record = await attendanceService.checkIn(req.user.id, req.body || {});
    return res.status(201).json({ data: record });
  } catch (err) {
    return next(err);
  }
};

const checkOut = async (req, res, next) => {
  try {
    const record = await attendanceService.checkOut(req.user.id, req.body || {});
    return res.status(200).json({ data: record });
  } catch (err) {
    return next(err);
  }
};

const getMyAttendance = async (req, res, next) => {
  try {
    const result = await attendanceService.getMyAttendance(req.user.id, req.query.month);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const requestCorrection = async (req, res, next) => {
  try {
    const record = await attendanceService.requestCorrection(req.user.id, req.params.id, req.body || {});
    return res.status(200).json({ data: record });
  } catch (err) {
    return next(err);
  }
};

const upsertManual = async (req, res, next) => {
  try {
    const record = await attendanceService.upsertManualAttendance(req.user.id, req.body || {});
    return res.status(200).json({ data: record });
  } catch (err) {
    return next(err);
  }
};

const listAttendance = async (req, res, next) => {
  try {
    const records = await attendanceService.listAttendance({
      month: req.query.month,
      employeeId: req.query.employeeId,
      verificationStatus: req.query.verificationStatus,
      correctionStatus: req.query.correctionStatus,
    });
    return res.status(200).json({ data: records });
  } catch (err) {
    return next(err);
  }
};

const verifyAttendance = async (req, res, next) => {
  try {
    const record = await attendanceService.verifyAttendance(req.user.id, req.params.id, req.body || {});
    return res.status(200).json({ data: record });
  } catch (err) {
    return next(err);
  }
};

const reviewCorrection = async (req, res, next) => {
  try {
    const record = await attendanceService.reviewCorrection(req.user.id, req.params.id, req.body || {});
    return res.status(200).json({ data: record });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  checkIn,
  checkOut,
  getMyAttendance,
  requestCorrection,
  upsertManual,
  listAttendance,
  verifyAttendance,
  reviewCorrection,
};
