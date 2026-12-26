// Auth business logic. Three things matter here:
//   1. Hashes go through bcrypt at cost 10 — see models/User.js for why.
//   2. `findByEmailForLogin` opts back into `passwordHash` (the field is
//      `select: false` on the schema) and ONLY this service touches it.
//   3. Anything returned to a controller goes through `toPublic`, which
//      strips every internal field and includes resolved RBAC permissions.
const { hash, compare } = require('../utils/password');
const userRepo = require('../repositories/userRepository');
const roleService = require('./roleService');
const { sign } = require('../utils/jwt');
const AppError = require('../utils/AppError');

const toPublic = (user, permissions = []) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  permissions,
});

const registerUser = async ({ name, email, password, role = 'EMPLOYEE' }) => {
  const passwordHash = await hash(password);
  const normalizedRole = String(role || 'EMPLOYEE').toUpperCase().trim();
  const user = await userRepo.create({ name, email, passwordHash, role: normalizedRole });
  const permissions = await roleService.getPermissionsForRole(user.role);
  const token = sign({ sub: user._id.toString(), email: user.email, role: user.role });
  return { user: toPublic(user, permissions), token };
};

const loginUser = async ({ email, password }) => {
  const user = await userRepo.findByEmailForLogin(email);
  if (!user) {
    throw AppError.unauthorized('Invalid credentials');
  }
  if (user.isActive === false) {
    throw AppError.unauthorized('Account has been deactivated');
  }
  const ok = await compare(password, user.passwordHash);
  if (!ok) {
    throw AppError.unauthorized('Invalid credentials');
  }
  const permissions = await roleService.getPermissionsForRole(user.role);
  const token = sign({ sub: user._id.toString(), email: user.email, role: user.role });
  return { user: toPublic(user, permissions), token };
};

const getUserById = async (id) => {
  const user = await userRepo.findById(id);
  if (!user) return null;
  const permissions = await roleService.getPermissionsForRole(user.role);
  return toPublic(user, permissions);
};

module.exports = { registerUser, loginUser, getUserById };
