import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

// All routes in this file require a valid JWT.
router.use(authenticate);

// GET /api/users/me
// Returns the currently logged-in user's profile.
router.get('/me', (req, res) => {
  res.json({ message: 'TODO: return current user profile', userId: req.user.sub });
});

export default router;
