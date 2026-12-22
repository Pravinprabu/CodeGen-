import cors from 'cors';
import express from 'express';
import { connectDB, getDbStatus } from './config/db.js';
import Expense from './models/Expense.js';
import Person from './models/Person.js';
import { createExpensesRouter } from './routes/expenses.js';
import { createPeopleRouter } from './routes/people.js';

function parseAllowedOrigins() {
  const raw = process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function createApp({
  personModel = Person,
  expenseModel = Expense,
  ensureDb = connectDB,
  dbStatus = getDbStatus,
} = {}) {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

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
      allowedHeaders: ['Content-Type'],
    }),
  );

  app.use(express.json());

  app.get('/', (req, res) => {
    res.status(200).json({
      service: 'SplitEasy API',
      status: 'ok',
      endpoints: [
        'GET /api/health',
        'GET /api/people',
        'POST /api/people',
        'DELETE /api/people/:id',
        'GET /api/expenses',
        'POST /api/expenses',
        'PUT /api/expenses/:id',
        'DELETE /api/expenses/:id',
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

  app.use('/api/people', createPeopleRouter({ personModel, expenseModel }));
  app.use('/api/expenses', createExpensesRouter({ personModel, expenseModel }));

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
      return res.status(400).json({ error: 'That person is already in the group.' });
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
