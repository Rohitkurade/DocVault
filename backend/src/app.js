import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import vaultRoutes from './routes/vaultRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { csrfProtection, issueCsrfToken } from './middleware/csrfMiddleware.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.clientOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(issueCsrfToken);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use(csrfProtection);
  app.use('/api/auth', authRoutes);
  app.use('/api/vault', vaultRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
