const settingsService = require('../services/settingsService');

const getSettings = async (req, res, next) => {
  try {
    const settings = await settingsService.getSettings();
    return res.status(200).json({ data: settings });
  } catch (err) {
    return next(err);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const settings = await settingsService.updateSettings(req.body || {});
    return res.status(200).json({ data: settings });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getSettings,
  updateSettings,
};
