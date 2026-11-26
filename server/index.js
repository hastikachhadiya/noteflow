import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { connectDB } from './config/db.js';
import authRoutes from './routes/auth.js';
import notesRoutes from './routes/notes.js';
import aiRoutes from './routes/ai.js';
import assistantRoutes from './routes/assistant.js';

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
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
app.use('/api/auth', authLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/assistant', assistantRoutes);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

const port = Number(process.env.PORT) || 5000;
const start = () => app.listen(port, () => console.log(`[noteflow-server] listening on http://localhost:${port}`));

connectDB()
  .then(start)
  .catch((err) => {
    console.error('DB connection failed:', err.message);
    // The AI assistant proxy is stateless, so it can run without MongoDB.
    if (process.env.ALLOW_NO_DB === 'true') {
      console.warn('[noteflow-server] starting without DB (AI assistant + health only)');
      start();
    } else {
      process.exit(1);
    }
  });
