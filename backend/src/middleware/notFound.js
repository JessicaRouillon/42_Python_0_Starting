/**
 * 404 handler.
 *
 * Registered just before errorHandler in app.js.
 * If a request reaches this point, no route matched it.
 */
export function notFound(req, res) {
  res.status(404).json({ error: { message: `Route ${req.method} ${req.path} not found` } });
}
