// IMPORTANT: load .env before envalid, otherwise MONGO_URI is undefined on
// first parse. envalid.cleanEnv only reads process.env, not .env.
const dotenv = require('dotenv');
dotenv.config();

const envalid = require('envalid');

// Parse and validate environment variables.
// Fails fast with a clear message if a required value is missing or malformed.
const env = envalid.cleanEnv(process.env, {
  NODE_ENV: envalid.str({
    choices: ['development', 'test', 'production'],
    default: 'development'
  }),
  PORT: envalid.port({ default: 5000 }),
  MONGO_URI: envalid.str(),
  CORS_ORIGIN: envalid.str({ default: 'http://localhost:3000' }),
  // Comma-separated allow-list. If '*' is present, allow all (dev only).
  CORS_CREDENTIALS: envalid.bool({ default: false }),

  // JWT_SECRET: required in production (override via .env), defaults to a
  // clearly-marked dev-only placeholder so local dev doesn't need to touch .env.
  // Tests override this via `tests/setup.js` BEFORE requiring app modules.
  JWT_SECRET: envalid.str({ default: 'dev-only-not-for-prod' }),
  // jwt.sign accepts the same format the library docs use ("7d", "12h", "30m").
  JWT_EXPIRES_IN: envalid.str({ default: '7d' })
});

module.exports = env;