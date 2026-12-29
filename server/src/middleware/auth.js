import { sanitizeUser, verifyAuthToken } from '../utils/auth.js';

export function createAuthMiddleware({ userModel }) {
  return async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required. Please log in.',
      });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({
        error: 'Authentication required. Please log in.',
      });
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      return res.status(401).json({
        error: 'Invalid or expired session. Please log in again.',
      });
    }

    const userId = payload?.sub;
    if (!userId) {
      return res.status(401).json({
        error: 'Invalid or expired session. Please log in again.',
      });
    }

    const user = await userModel.findById(userId).select('-password');
    if (!user) {
      return res.status(401).json({
        error: 'Account not found. Please log in again.',
      });
    }

    req.user = sanitizeUser(user);
    return next();
  };
}
