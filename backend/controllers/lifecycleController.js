const lifecycleService = require('../services/lifecycleService');

// Templates
const listTemplates = async (req, res, next) => {
  try {
    const templates = await lifecycleService.listTemplates({
      type: req.query.type,
      activeOnly: req.query.activeOnly === 'true',
    });
    return res.status(200).json({ data: templates });
  } catch (err) {
    return next(err);
  }
};

const createTemplate = async (req, res, next) => {
  try {
    const tpl = await lifecycleService.createTemplate(req.body || {});
    return res.status(201).json({ data: tpl });
  } catch (err) {
    return next(err);
  }
};

const updateTemplate = async (req, res, next) => {
  try {
    const tpl = await lifecycleService.updateTemplate(req.params.id, req.body || {});
    return res.status(200).json({ data: tpl });
  } catch (err) {
    return next(err);
  }
};

const deleteTemplate = async (req, res, next) => {
  try {
    const result = await lifecycleService.deleteTemplate(req.params.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

// Cases
const getMyCases = async (req, res, next) => {
  try {
    const result = await lifecycleService.getMyCases(req.user.id);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const listCases = async (req, res, next) => {
  try {
    const cases = await lifecycleService.listCases({
      type: req.query.type,
      status: req.query.status,
      employeeId: req.query.employeeId,
    });
    return res.status(200).json({ data: cases });
  } catch (err) {
    return next(err);
  }
};

const getCaseById = async (req, res, next) => {
  try {
    const result = await lifecycleService.getCaseById(req.params.id, req.user.id, req.user.permissions);
    return res.status(200).json({ data: result });
  } catch (err) {
    return next(err);
  }
};

const startOnboarding = async (req, res, next) => {
  try {
    const doc = await lifecycleService.startOnboarding(req.body?.employeeId, req.body || {}, req.user.id);
    return res.status(201).json({ data: doc });
  } catch (err) {
    return next(err);
  }
};

const startOffboarding = async (req, res, next) => {
  try {
    const doc = await lifecycleService.startOffboarding(req.body?.employeeId, req.body || {}, req.user.id);
    return res.status(201).json({ data: doc });
  } catch (err) {
    return next(err);
  }
};

const addTask = async (req, res, next) => {
  try {
    const doc = await lifecycleService.addTaskToCase(req.params.id, req.body || {});
    return res.status(201).json({ data: doc });
  } catch (err) {
    return next(err);
  }
};

const toggleTask = async (req, res, next) => {
  try {
    const doc = await lifecycleService.toggleTask(
      req.params.id,
      req.params.taskId,
      req.body || {},
      req.user.id,
      req.user.permissions
    );
    return res.status(200).json({ data: doc });
  } catch (err) {
    return next(err);
  }
};

const getSettlementPreview = async (req, res, next) => {
  try {
    const preview = await lifecycleService.getSettlementPreview(req.params.id);
    return res.status(200).json({ data: preview });
  } catch (err) {
    return next(err);
  }
};

const completeCase = async (req, res, next) => {
  try {
    const doc = await lifecycleService.completeCase(req.params.id, req.user.id, req.body || {});
    return res.status(200).json({ data: doc });
  } catch (err) {
    return next(err);
  }
};

const cancelCase = async (req, res, next) => {
  try {
    const doc = await lifecycleService.cancelCase(req.params.id);
    return res.status(200).json({ data: doc });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  getMyCases,
  listCases,
  getCaseById,
  startOnboarding,
  startOffboarding,
  addTask,
  toggleTask,
  getSettlementPreview,
  completeCase,
  cancelCase,
};
