import { Router } from 'express';
import { z } from 'zod';
import PlannerTask from '../models/PlannerTask.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
const time = z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM');

const taskSchema = z.object({
  date: day,
  title: z.string().trim().min(1).max(200),
  start: time.optional(),
  end: time.optional(),
  done: z.boolean().optional(),
  note: z.string().nullable().optional(),
});

const patchSchema = taskSchema.partial();

const noteRef = (value) => (typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value) ? value : null);

// List a date range (defaults to today)
router.get('/', async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const from = day.safeParse(req.query.from).success ? req.query.from : today;
  const to = day.safeParse(req.query.to).success ? req.query.to : from;
  const tasks = await PlannerTask.find({ owner: req.user._id, date: { $gte: from, $lte: to } })
    .sort({ date: 1, start: 1, createdAt: 1 });
  res.json(tasks);
});

router.post('/', async (req, res) => {
  const parsed = taskSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  const task = await PlannerTask.create({ ...parsed.data, note: noteRef(parsed.data.note), owner: req.user._id });
  res.status(201).json(task);
});

router.patch('/:id', async (req, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  const update = { ...parsed.data };
  if ('note' in update) update.note = noteRef(update.note);
  const task = await PlannerTask.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, update, { new: true, runValidators: true });
  if (!task) return res.status(404).json({ error: 'Not found' });
  res.json(task);
});

router.delete('/:id', async (req, res) => {
  const result = await PlannerTask.deleteOne({ _id: req.params.id, owner: req.user._id });
  if (!result.deletedCount) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

export default router;
