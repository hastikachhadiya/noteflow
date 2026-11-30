import { Router } from 'express';
import { z } from 'zod';
import Settings from '../models/Settings.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const schema = z.object({
  theme: z.enum(['dark', 'light']).optional(),
  lang: z.string().trim().min(1).max(10).optional(),
  motion: z.enum(['system', 'reduced']).optional(),
  aiBackend: z.string().trim().max(500).optional(),
  aiModel: z.string().trim().max(100).optional(),
});

// Read (creates defaults on first use)
router.get('/', async (req, res) => {
  let settings = await Settings.findOne({ owner: req.user._id });
  if (!settings) settings = await Settings.create({ owner: req.user._id });
  res.json(settings);
});

// Update
router.put('/', async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  if (!Object.keys(parsed.data).length) return res.status(400).json({ error: 'Nothing to update' });
  const settings = await Settings.findOneAndUpdate(
    { owner: req.user._id },
    { $set: parsed.data },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.json(settings);
});

export default router;
