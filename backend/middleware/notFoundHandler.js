// JSON 404 handler — kept last in the middleware chain.
const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} does not exist`,
    },
  });
};

module.exports = notFoundHandler;
