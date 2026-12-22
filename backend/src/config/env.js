import dotenv from 'dotenv';

dotenv.config();

const REQUIRED_VARS = ['MONGO_URI', 'JWT_SECRET'];

export function loadEnv() {
  const missing = REQUIRED_VARS.filter(
    (name) => !process.env[name] || !process.env[name].trim()
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Check backend/.env.`
    );
  }

  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  if (isProduction && process.env.JWT_SECRET.trim().length < 32) {
    throw new Error(
      'JWT_SECRET must be at least 32 characters in production.'
    );
  }

  const clientOrigins = (
    process.env.CLIENT_ORIGIN ||
    'http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv,
    isProduction,
    port: Number(process.env.PORT) || 5001,
    mongoUri: process.env.MONGO_URI.trim(),
    jwtSecret: process.env.JWT_SECRET.trim(),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    clientOrigins,
    cookieSameSite:
      process.env.COOKIE_SAMESITE || (isProduction ? 'strict' : 'lax'),
  };
}

export const env = loadEnv();
