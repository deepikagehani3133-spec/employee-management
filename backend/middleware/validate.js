// Generic validate middleware. Throws an AppError with a 400 + VALIDATION_ERROR
// and a flat details array; the global error handler turns it into JSON.
// The thrown shape matches what the rest of the app expects to see in
// `error.details` — so the frontend can render it next to fields.
const AppError = require('../utils/AppError');

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return next(AppError.badRequest('Request validation failed', details));
  }
  // Replace with the parsed (trimmed/lowercased) data so downstream
  // services don't have to re-run the same rules.
  req[source] = result.data;
  return next();
};

module.exports = validate;
