import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { seedData } from './scripts/db-seed.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('[noteflow-server] JWT_SECRET must be set to at least 32 characters.');
  console.error('  Copy server/.env.example to server/.env and generate one: openssl rand -hex 32');
  process.exit(1);
}

const app = createApp();

const port = Number(process.env.PORT) || 5000;
const start = () => {
  const server = app.listen(port, () => console.log(`[noteflow-server] listening on http://localhost:${port}`));

  const shutdown = async (signal) => {
    console.log(`[noteflow-server] ${signal} received, shutting down`);
    server.close();
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
};

connectDB()
  .then(async (conn) => {
    // A throwaway in-memory DB starts empty; seed the demo account so the app
    // is usable immediately after every restart (set AUTO_SEED=false to skip).
    if (process.env.USE_MEMORY_DB === 'true' && process.env.AUTO_SEED !== 'false') {
      try {
        await seedData(conn.db);
      } catch (err) {
        console.warn('[noteflow-server] demo seed skipped:', err.message);
      }
    }
    start();
  })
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
