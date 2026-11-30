import { Router } from 'express';
import { z } from 'zod';
import { chat } from '../services/deepseek.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

/**
 * The bundled static app runs on localhost and has no login session, so in
 * development we allow local requests through. Any non-local request still
 * needs a valid auth cookie.
 */
function isLocalRequest(req) {
  if (process.env.NODE_ENV === 'production') return false;
  const ip = req.ip || req.socket?.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

const completeSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string().min(1).max(60_000),
  })).min(1).max(60),
  json: z.boolean().optional(),
  temperature: z.number().min(0).max(2).optional(),
});

async function handle(req, res) {
  const parsed = completeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
  }
  try {
    const content = await chat(parsed.data.messages, {
      json: parsed.data.json,
      temperature: parsed.data.temperature ?? 0.4,
    });
    res.json({ content });
  } catch (err) {
    if (err.code === 'AI_NOT_CONFIGURED') {
      return res.status(503).json({ error: 'AI is not configured' });
    }
    console.error('[assistant] AI provider error:', err.message);
    return res.status(502).json({ error: 'AI provider request failed' });
  }
}

// Stateless completion proxy — no database access, works for chat, summaries,
// task extraction, translation and note generation.
router.post('/complete', (req, res) => {
  if (isLocalRequest(req)) return handle(req, res);
  return requireAuth(req, res, () => handle(req, res));
});

export default router;
