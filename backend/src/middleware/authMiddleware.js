import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/token.js';

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return res.status(401).json({
        error: 'Authentication required. Please log in.',
      });
    }

    const payload = verifyAuthToken(token);
    if (!payload?.sub) {
      return res.status(401).json({
        error: 'Invalid authentication session.',
      });
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return res.status(401).json({
        error: 'Account not found. Please log in again.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    if (
      err?.name === 'TokenExpiredError' ||
      err?.name === 'JsonWebTokenError'
    ) {
      return res.status(401).json({
        error: 'Session expired or invalid. Please log in again.',
      });
    }
    return next(err);
  }
}
