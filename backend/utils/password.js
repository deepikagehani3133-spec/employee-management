const bcrypt = require('bcryptjs');

const BCRYPT_COST = 10;

const hash = async (password) => {
  return bcrypt.hash(password, BCRYPT_COST);
};

const compare = async (password, passwordHash) => {
  return bcrypt.compare(password, passwordHash);
};

module.exports = { hash, compare };
