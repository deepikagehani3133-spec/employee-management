// Shared test setup. Sets NODE_ENV=test BEFORE any module is required
// (so `envalid` parses test-friendly defaults and `server.js` skips its
// auto-connect), points at a local MongoDB, and exposes the standard
// Jest hooks.
//
// We use the user's locally-running MongoDB (the one referenced by
// `backend/.env`) instead of `mongodb-memory-server` — the mongodb-memory
// binary download is ~150MB and the dev machine may not have outbound
// access to fetch it. The dedicated `employee_test` db means tests can't
// accidentally pollute the developer's `employee_db`.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CORS_ORIGIN = 'http://localhost:3000';

const mongoose = require('mongoose');

const TEST_DB_NAME = 'employee_test';
const TEST_DB_URI = `mongodb://127.0.0.1:27017/${TEST_DB_NAME}`;

module.exports = {
  async connect() {
    process.env.MONGO_URI = TEST_DB_URI;
    await mongoose.connect(TEST_DB_URI);
  },

  async disconnect() {
    // Drop the test database on disconnect so each run starts clean — this
    // is the safety net for cases where `clearDb` misses a collection.
    try {
      await mongoose.connection.dropDatabase();
    } catch (_err) {
      // disconnect runs in afterAll after the connection may already be
      // closing; ignore failures here.
    }
    await mongoose.disconnect();
  },

  // Reset every collection between tests so they don't bleed state.
  async clearDb() {
    const { collections } = mongoose.connection;
    for (const name of Object.keys(collections)) {
      await collections[name].deleteMany({});
    }
  }
};