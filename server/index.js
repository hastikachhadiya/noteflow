import 'dotenv/config';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';

const app = createApp();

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
