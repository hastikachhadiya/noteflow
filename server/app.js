import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import notesRoutes from './routes/notes.js';
import aiRoutes from './routes/ai.js';
import assistantRoutes from './routes/assistant.js';

/**
 * Builds the Express app without starting a listener, so it can be imported
 * by tests (supertest) as well as by index.js.
 */
export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());

  // Allow the configured client origin plus the bundled static app.
  const allowedOrigins = new Set(
    [
      ...(process.env.CLIENT_ORIGIN || '').split(','),
      'http://localhost:5173',
      'http://localhost:3210',
      'http://127.0.0.1:3210',
    ].map((s) => s.trim()).filter(Boolean),
  );
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(Object.assign(new Error('Not allowed by CORS'), { status: 403 }));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Tight limit only on credential endpoints; /me is polled by the client.
  const credentialLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  });
  app.use('/api/auth/login', credentialLimiter);
  app.use('/api/auth/signup', credentialLimiter);

  app.use('/api/auth', authRoutes);
  app.use('/api/notes', notesRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/assistant', assistantRoutes);

  app.get('/api/health', (_req, res) => res.json({ ok: true, ai: Boolean(process.env.DEEPSEEK_API_KEY) }));

  // Unknown routes must return JSON, not Express' HTML error page.
  app.use((req, res) => {
    res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });
  });

  // Central error handler: async route failures become JSON errors instead of
  // crashing the request (Express 5 forwards rejected promises).
  app.use((err, _req, res, _next) => {
    if (res.headersSent) return;
    const status = err.status || 500;
    if (status >= 500) console.error('[noteflow-server]', err);
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  });

  return app;
}

export default createApp;
