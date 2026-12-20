const payrollService = require('../services/payrollService');

const getMyPayslips = async (req, res, next) => {
  try {
    const items = await payrollService.getMyPayslips(req.user.id);
    return res.status(200).json({ data: items });
  } catch (err) {
    return next(err);
  }
};

const listRuns = async (req, res, next) => {
  try {
    const runs = await payrollService.listRuns();
    return res.status(200).json({ data: runs });
  } catch (err) {
    return next(err);
  }
};

const generateDraft = async (req, res, next) => {
  try {
    const result = await payrollService.generateDraftRun(req.user.id, req.body || {});
    return res.status(201).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const getRunDetails = async (req, res, next) => {
  try {
    const result = await payrollService.getRunDetails(req.params.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const updateDraftItem = async (req, res, next) => {
  try {
    const result = await payrollService.updateDraftItem(req.params.id, req.body || {});
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const finalizeRun = async (req, res, next) => {
  try {
    const result = await payrollService.finalizeRun(req.user.id, req.params.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const exportCsv = async (req, res, next) => {
  try {
    const { filename, csv } = await payrollService.exportRunCsv(req.params.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getMyPayslips,
  listRuns,
  generateDraft,
  getRunDetails,
  updateDraftItem,
  finalizeRun,
  exportCsv,
};
