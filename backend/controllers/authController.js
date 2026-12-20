// Thin controller. No business logic here — authService.js owns hashing,
// comparing, and signing. This file only translates (req → service → res).
const authService = require('../services/authService');
const AppError = require('../utils/AppError');

const register = async (req, res, next) => {
  try {
    const { user, token } = await authService.registerUser(req.body);
    res.status(201).json({ user, token });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { user, token } = await authService.loginUser(req.body);
    res.status(200).json({ user, token });
  } catch (err) {
    next(err);
  }
};

const me = async (req, res, next) => {
  try {
    const user = await authService.getUserById(req.user.id);
    if (!user) {
      throw AppError.notFound(`User ${req.user.id} not found`);
    }
    res.json(user);
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, me };