const SystemSetting = require('../models/SystemSetting');

const findDefault = () => SystemSetting.findOne({ key: 'default' });

const createDefault = (data = {}) => SystemSetting.create({ key: 'default', ...data });

module.exports = {
  findDefault,
  createDefault,
};
