import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import profileRoutes from './routes/profiles.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';

const app = express();

// Set secure HTTP headers (hides server info, prevents clickjacking, etc.).
app.use(helmet());

// Only allow requests from our frontend origin.
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost',
    credentials: true,
  })
);

// Parse incoming JSON and URL-encoded bodies.
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Limit each IP to 100 requests per 15 minutes on all /api routes.
const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// Health check — useful for Docker and CI to verify the server is up.
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/profiles', profileRoutes);

// Error handling — these two must always be last.
app.use(notFound);
app.use(errorHandler);

export default app;
