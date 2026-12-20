// Lazy app loader — depends on the setup having set process.env.MONGO_URI.
// Each test file imports this AFTER setup.connect() so the URI is right.
// `module.exports = () => require('../server')` is the natural shape here,
// but the rate-limit test needs a handle on the Express app + the limiter
// to reset between groups. Return both.
const path = require('path');

module.exports = () => {
  // Resolve server.js so require() always re-runs the side effects (which
  // build the Express app and the auth middleware); the tests need a fresh
  // app per worker.
  const serverPath = path.resolve(__dirname, '..', 'server.js');
  const app = require(serverPath);
  const auth = require('../middleware/auth');

  return Object.assign(app, {
    resetLoginLimiter: () => {
      if (!auth.loginLimiter || typeof auth.loginLimiter.resetKey !== 'function') return;
      // Reset for every IP supertest could plausibly be seen as — both IPv4
      // and IPv6-mapped-IPv4 forms. express-rate-limit keys on the request
      // IP, which depends on whether the app trusts the proxy.
      for (const key of ['127.0.0.1', '::ffff:127.0.0.1', '::1']) {
        auth.loginLimiter.resetKey(key);
      }
    }
  });
};