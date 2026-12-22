import crypto from 'crypto';
import { env } from '../config/env.js';

export const CSRF_COOKIE_NAME = 'docvault_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export function createCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function issueCsrfToken(req, res, next) {
  let token = req.cookies?.[CSRF_COOKIE_NAME];
  if (!token) {
    token = createCsrfToken();
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      secure: env.isProduction,
      sameSite: env.cookieSameSite,
      path: '/',
    });
  }
  res.locals.csrfToken = token;
  next();
}

export function csrfProtection(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    Buffer.byteLength(headerToken) !== Buffer.byteLength(cookieToken) ||
    !crypto.timingSafeEqual(Buffer.from(headerToken), Buffer.from(cookieToken))
  ) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token.' });
  }

  return next();
}
