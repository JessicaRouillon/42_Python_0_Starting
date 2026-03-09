import jwt from 'jsonwebtoken';

/**
 * Protects routes that require authentication.
 *
 * Expects the request to have an Authorization header in this format:
 *   Authorization: Bearer <token>
 *
 * If the token is valid, the decoded payload is attached to req.user
 * so that controllers can access the logged-in user's ID via req.user.sub.
 *
 * Usage in a route file:
 *   router.get('/me', authenticate, usersController.getMe);
 */
export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: { message: 'Authentication required' } });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // payload contains { sub: userId, iat, exp }
    next();
  } catch {
    return res.status(401).json({ error: { message: 'Invalid or expired token' } });
  }
}
