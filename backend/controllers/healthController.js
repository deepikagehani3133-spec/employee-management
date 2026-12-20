const mongoose = require('mongoose');
const env = require('../config/env');

const healthCheck = async (req, res) => {
  const mongoState = mongoose.connection.readyState; // 0..3
  const mongoUp = mongoState === 1;
  const status = mongoUp ? 'ok' : 'degraded';
  const httpCode = mongoUp ? 200 : 503;

  res.status(httpCode).json({
    status,
    uptime: process.uptime(),
    mongo: {
      state: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoState] || 'unknown',
      up: mongoUp,
    },
    env: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
};

module.exports = healthCheck;
