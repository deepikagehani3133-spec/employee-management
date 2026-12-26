const service = require('../services/employeeService');

const list = async (req, res, next) => {
  try {
    const result = await service.listEmployees({
      page: req.query.page,
      limit: req.query.limit
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
};

const getOne = async (req, res, next) => {
  try {
    const employee = await service.getEmployee(req.params.id);
    if (!employee) {
      const AppError = require('../utils/AppError');
      throw AppError.notFound(`Employee ${req.params.id} not found`);
    }
    res.json(employee);
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const employee = await service.createEmployee(req.body, req.user?.id || null);
    res.status(201).json(employee);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const employee = await service.updateEmployee(req.params.id, req.body);
    if (!employee) {
      const AppError = require('../utils/AppError');
      throw AppError.notFound(`Employee ${req.params.id} not found`);
    }
    res.json(employee);
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    await service.deleteEmployee(req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

module.exports = { list, getOne, create, update, remove };
