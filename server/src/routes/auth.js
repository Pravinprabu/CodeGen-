import { Router } from 'express';
import {
  comparePassword,
  hashPassword,
  sanitizeUser,
  signAuthToken,
} from '../utils/auth.js';
import {
  validateLoginPayload,
  validateRegisterPayload,
} from '../utils/validators.js';

export function createAuthRouter({ userModel, authMiddleware }) {
  const router = Router();

  // POST /api/auth/register - create a new account and return JWT + sanitized user
  router.post('/register', async (req, res) => {
    const validation = validateRegisterPayload(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const { name, email, password } = validation.data;
    const existing = await userModel.findOne({ email });
    if (existing) {
      return res.status(400).json({
        error: 'An account with this email is already registered.',
      });
    }

    const hashedPassword = await hashPassword(password);
    const createdUser = await userModel.create({
      name,
      email,
      password: hashedPassword,
    });

    const user = sanitizeUser(createdUser);
    const token = signAuthToken(user);

    return res.status(201).json({ token, user });
  });

  // POST /api/auth/login - verify password and return JWT + sanitized user
  router.post('/login', async (req, res) => {
    const validation = validateLoginPayload(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const { email, password } = validation.data;
    const userDoc = await userModel.findOne({ email }).select('+password');
    if (!userDoc) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const passwordMatches = await comparePassword(password, userDoc.password);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = sanitizeUser(userDoc);
    const token = signAuthToken(user);

    return res.status(200).json({ token, user });
  });

  // GET /api/auth/me - return the currently logged-in user
  router.get('/me', authMiddleware, (req, res) => {
    return res.status(200).json({ user: req.user });
  });

  return router;
}
