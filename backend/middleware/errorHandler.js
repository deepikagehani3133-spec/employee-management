// Centralized error handler. Express recognises this as an error handler because
// of the 4-argument signature. Never leaks stack traces in production.
const env = require('../config/env');

function buildPayload(err) {
  // Zod validation error (defense in depth — most validators use safeParse
  // and throw an AppError, but if a ZodError ever escapes, normalise it here)
  if (err.name === 'ZodError') {
    return {
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: err.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      },
    };
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    return {
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: err.message,
          details: err.errors,
        },
      },
    };
  }

  // Duplicate-key error (e.g. unique email)
  if (err.code === 11000) {
    return {
      status: 409,
      body: {
        error: {
          code: 'DUPLICATE_KEY',
          message: 'A record with the provided unique field already exists',
          details: err.keyValue,
        },
      },
    };
  }

  // Cast errors (e.g. invalid ObjectId)
  if (err.name === 'CastError') {
    return {
      status: 400,
      body: {
        error: {
          code: 'INVALID_ID',
          message: `Invalid ${err.path}: ${err.value}`,
        },
      },
    };
  }

  // Application-thrown errors (carrying status + code)
  if (err.status && err.code) {
    return {
      status: err.status,
      body: { error: { code: err.code, message: err.message, details: err.details } },
    };
  }

  // Unknown
  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL_ERROR',
        message:
          env.NODE_ENV === 'production'
            ? 'Internal server error'
            : err.message,
      },
    },
  };
}

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const { status, body } = buildPayload(err);

  if (status >= 500) {
    // Log full stack for unexpected errors
    // eslint-disable-next-line no-console
    console.error('[error]', err);
  }

  res.status(status).json(body);
};

module.exports = errorHandler;
