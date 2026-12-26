// IMPORTANT: env validation must run first so all downstream code can rely on
// typed, validated environment variables. Do not move this import.
const env = require('./config/env');

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');

const employeeRoutes = require('./routes/employeeRoutes');
const authRoutes = require('./routes/authRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const leaveTypeRoutes = require('./routes/leaveTypeRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const overtimeRoutes = require('./routes/overtimeRoutes');
const payrollRoutes = require('./routes/payrollRoutes');
const roleRoutes = require('./routes/roleRoutes');
const userRoutes = require('./routes/userRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const holidayRoutes = require('./routes/holidayRoutes');
const lifecycleRoutes = require('./routes/lifecycleRoutes');
const assetRoutes = require('./routes/assetRoutes');
const healthRoutes = require('./routes/healthRoutes');
const errorHandler = require('./middleware/errorHandler');
const notFoundHandler = require('./middleware/notFoundHandler');

const app = express();

// In production the default JWT_SECRET is a placeholder — refuse to boot if
// it slipped through. Tests override JWT_SECRET before requiring this module.
if (env.isProduction && env.JWT_SECRET === 'dev-only-not-for-prod') {
  // eslint-disable-next-line no-console
  console.error('JWT_SECRET must be set in production');
  process.exit(1);
}

// Security headers
app.use(helmet());

// CORS — allow-list driven by env. In dev this is the Vite server on :3000.
const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
app.use(
  cors({
    origin: (origin, cb) => {
      // Allow tools like curl/Postman (no Origin header) and matching dev origins.
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: env.CORS_CREDENTIALS,
  })
);

// Body parsing with a sensible size cap.
app.use(express.json({ limit: '100kb' }));

// Health check (also used as the readiness probe in deployments).
app.use('/health', healthRoutes);

// Application routes
app.get('/', (req, res) => {
  res.send('server is running');
});

app.use('/api/employees', employeeRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/leave-types', leaveTypeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/overtime', overtimeRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/users', userRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/lifecycle', lifecycleRoutes);
app.use('/api/assets', assetRoutes);

// 404 for unknown routes (must come after all route definitions)
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);

// Connect to MongoDB BEFORE listening, so we fail fast on bad config.
// In tests (`NODE_ENV=test`) we skip auto-connect — Jest's setup boots a
// `mongodb-memory-server` and connects before the first request runs.
if (env.NODE_ENV !== 'test') {
  mongoose
    .connect(env.MONGO_URI)
    .then(() => {
      // eslint-disable-next-line no-console
      console.log('mongo db connected');
      app.listen(env.PORT, () => {
        // eslint-disable-next-line no-console
        console.log(`server is running on port ${env.PORT} (${env.NODE_ENV})`);
      });
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error('Failed to connect to MongoDB:', err.message);
      process.exit(1);
    });
}

// Log unhandled promise rejections instead of dying silently.
process.on('unhandledRejection', (err) => {
  // eslint-disable-next-line no-console
  console.error('Unhandled Promise Rejection:', err);
});

process.on('uncaughtException', (err) => {
  // eslint-disable-next-line no-console
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

module.exports = app;
