import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();

// All routes in this file require a valid JWT.
router.use(authenticate);

// GET /api/profiles/suggestions
// Returns a list of profiles matching the current user's preferences.
router.get('/suggestions', (req, res) => {
  res.json({ message: 'TODO: return suggested profiles', userId: req.user.sub });
});

export default router;
