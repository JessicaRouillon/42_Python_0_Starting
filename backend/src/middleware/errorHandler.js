/**
 * Central error handler.
 *
 * Express identifies this as an error handler because it has 4 parameters (err, req, res, next).
 * It must be registered LAST in app.js, after all routes.
 *
 * Never leaks stack traces in production — only the message is returned.
 */
export function errorHandler(err, _req, res, _next) {
  const status = err.status || err.statusCode || 500;
  const isDev = process.env.NODE_ENV === 'development';

  console.error(`[${status}] ${err.message}`, isDev ? err.stack : '');

  res.status(status).json({
    error: {
      message: status === 500 && !isDev ? 'Internal server error' : err.message,
      ...(isDev && { stack: err.stack }),
    },
  });
}
