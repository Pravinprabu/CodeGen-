import cors from 'cors';
import express from 'express';
import { connectDB, getDbStatus } from './config/db.js';
import { createAuthMiddleware } from './middleware/auth.js';
import Expense from './models/Expense.js';
import Group from './models/Group.js';
import User from './models/User.js';
import { createAuthRouter } from './routes/auth.js';
import { createGroupsRouter } from './routes/groups.js';

function parseAllowedOrigins() {
  const raw = process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function createApp({
  userModel = User,
  groupModel = Group,
  expenseModel = Expense,
  ensureDb = connectDB,
  dbStatus = getDbStatus,
} = {}) {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();
  const authMiddleware = createAuthMiddleware({ userModel });

  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests with no Origin header (Postman, Thunder Client, curl)
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS.`));
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.use(express.json());

  app.get('/', (req, res) => {
    res.status(200).json({
      service: 'SplitEasy API (Week 3: Auth & Groups)',
      status: 'ok',
      endpoints: [
        'GET /api/health',
        'POST /api/auth/register',
        'POST /api/auth/login',
        'GET /api/auth/me',
        'GET /api/groups',
        'POST /api/groups',
        'PUT /api/groups/:id',
        'DELETE /api/groups/:id',
        'GET /api/groups/:id/expenses',
        'POST /api/groups/:id/expenses',
        'PUT /api/groups/:id/expenses/:expenseId',
        'DELETE /api/groups/:id/expenses/:expenseId',
      ],
    });
  });

  app.get('/api/health', async (req, res) => {
    try {
      await ensureDb();
      return res.status(200).json({ status: 'ok', db: dbStatus() });
    } catch {
      return res.status(503).json({
        status: 'error',
        db: 'disconnected',
        error: 'Database connection unavailable.',
      });
    }
  });

  // Ensure MongoDB connection is ready before API routes run (safe for serverless cold starts).
  app.use('/api', async (req, res, next) => {
    try {
      await ensureDb();
      return next();
    } catch (err) {
      console.error('Database connection failed:', err?.message || err);
      return res.status(503).json({
        error: 'Database connection unavailable. Please try again shortly.',
      });
    }
  });

  app.use('/api/auth', createAuthRouter({ userModel, authMiddleware }));
  app.use('/api/groups', authMiddleware, createGroupsRouter({ groupModel, expenseModel }));

  // 404 fallback for unknown routes
  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
  });

  // Centralized error handler (Express 5 forwards async rejections here automatically)
  app.use((err, req, res, _next) => {
    if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    if (err?.code === 11000) {
      if (err?.keyPattern?.email) {
        return res.status(400).json({ error: 'An account with this email is already registered.' });
      }
      return res.status(400).json({ error: 'Duplicate value violates a unique constraint.' });
    }
    if (err?.name === 'ValidationError') {
      const firstError = Object.values(err.errors || {})[0]?.message || 'Validation failed.';
      return res.status(400).json({ error: firstError });
    }
    if (err?.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid ID format.' });
    }
    if (typeof err?.message === 'string' && err.message.includes('not allowed by CORS')) {
      return res.status(403).json({ error: err.message });
    }

    console.error('Server error:', err?.message || err);
    const statusCode = err?.statusCode || err?.status || 500;
    return res.status(statusCode).json({
      error: statusCode >= 500 ? 'Internal server error.' : err.message || 'Request failed.',
    });
  });

  return app;
}

const app = createApp();
export default app;
