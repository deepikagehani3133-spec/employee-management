const holidayService = require('../services/holidayService');

const list = async (req, res, next) => {
  try {
    const holidays = await holidayService.listHolidays({
      year: req.query.year,
      month: req.query.month,
    });
    return res.status(200).json({ data: holidays });
  } catch (err) {
    return next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const holiday = await holidayService.createHoliday(req.body || {});
    return res.status(201).json({ data: holiday });
  } catch (err) {
    return next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const holiday = await holidayService.updateHoliday(req.params.id, req.body || {});
    return res.status(200).json({ data: holiday });
  } catch (err) {
    return next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    const result = await holidayService.deleteHoliday(req.params.id);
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
