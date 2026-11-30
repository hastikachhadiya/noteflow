import { Router } from 'express';
import { z } from 'zod';
import Note from '../models/Note.js';
import NoteVersion from '../models/NoteVersion.js';
import Attachment from '../models/Attachment.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const noteSchema = z.object({
  title: z.string().trim().min(3).max(100),
  content: z.string().min(1),
  category: z.enum(['Personal', 'Work', 'Ideas', 'Shopping']).optional(),
  tags: z.array(z.string().trim().min(2).max(20)).max(5).optional(),
  colour: z.enum(['emerald', 'sky', 'amber', 'rose', 'violet', 'slate']).optional(),
  pinned: z.boolean().optional(),
  archived: z.boolean().optional(),
  trashed: z.boolean().optional(),
  status: z.enum(['todo', 'doing', 'done']).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  reminderAt: z.string().datetime({ offset: true }).nullable().optional(),
});

const partialSchema = noteSchema.partial();

function sanitizeTags(tags) {
  if (!Array.isArray(tags)) return undefined;
  const seen = new Set();
  const out = [];
  for (const t of tags) {
    const v = String(t).trim().slice(0, 20);
    if (v.length < 2 || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= 5) break;
  }
  return out;
}

// Counts
router.get('/counts', async (req, res) => {
  const notes = await Note.find({ owner: req.user._id });
  res.json({
    total: notes.filter((n) => !n.trashed && !n.archived).length,
    pinned: notes.filter((n) => n.pinned && !n.trashed && !n.archived).length,
    archived: notes.filter((n) => n.archived && !n.trashed).length,
    trashed: notes.filter((n) => n.trashed).length,
  });
});

// List
router.get('/', async (req, res) => {
  const { q, category, colour, tag, pin, view = 'active' } = req.query;
  const filter = { owner: req.user._id };
  if (view === 'trash') filter.trashed = true;
  else if (view === 'archived') { filter.archived = true; filter.trashed = false; }
  else { filter.archived = false; filter.trashed = false; }
  if (category && category !== 'all') filter.category = category;
  if (colour && colour !== 'all') filter.colour = colour;
  if (tag && tag !== 'all') filter.tags = tag;
  if (pin === 'pinned') filter.pinned = true;
  if (pin === 'unpinned') filter.pinned = false;

  let notes = await Note.find(filter).sort({ updatedAt: -1 });
  if (q) {
    const needle = String(q).toLowerCase().trim();
    notes = notes.filter((n) => [n.title, n.content, ...(n.tags || [])].join('\n').toLowerCase().includes(needle));
  }
  res.json(notes);
});

// Export (all notes)
router.get('/export', async (req, res) => {
  const notes = await Note.find({ owner: req.user._id });
  res.json(notes);
});

// Import
router.post('/import', async (req, res) => {
  const { notes: incoming, mode = 'merge' } = req.body || {};
  if (!Array.isArray(incoming)) return res.status(400).json({ error: 'Expected an array of notes' });
  const allowed = ['Personal', 'Work', 'Ideas', 'Shopping'];
  const colours = ['emerald', 'sky', 'amber', 'rose', 'violet', 'slate'];
  const coerce = (raw) => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    if (typeof raw.title !== 'string' || typeof raw.content !== 'string') return null;
    return {
      title: raw.title.slice(0, 100),
      content: raw.content,
      category: allowed.includes(raw.category) ? raw.category : 'Personal',
      colour: colours.includes(raw.colour) ? raw.colour : 'emerald',
      tags: Array.isArray(raw.tags) ? raw.tags.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 20)).slice(0, 5) : [],
      pinned: Boolean(raw.pinned),
      archived: Boolean(raw.archived),
      trashed: Boolean(raw.trashed),
      status: ['todo', 'doing', 'done'].includes(raw.status) ? raw.status : 'todo',
      dueDate: typeof raw.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dueDate) ? new Date(raw.dueDate) : null,
      reminderAt: typeof raw.reminderAt === 'string' && !Number.isNaN(Date.parse(raw.reminderAt)) ? new Date(raw.reminderAt) : null,
    };
  };
  const valid = incoming.map(coerce).filter(Boolean);
  if (!valid.length) return res.status(400).json({ error: 'No valid notes found' });

  if (mode === 'replace') {
    await Note.deleteMany({ owner: req.user._id });
  }
  const created = await Note.insertMany(valid.map((n) => ({ ...n, owner: req.user._id })));
  res.json({ imported: created.length });
});

// Empty trash
router.post('/empty-trash', async (req, res) => {
  await Note.deleteMany({ owner: req.user._id, trashed: true });
  res.json({ ok: true });
});

// Get one
router.get('/:id', async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, owner: req.user._id });
  if (!note) return res.status(404).json({ error: 'Not found' });
  res.json(note);
});

// Create
router.post('/', async (req, res) => {
  const parsed = noteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  const data = { ...parsed.data, owner: req.user._id };
  if (data.tags) data.tags = sanitizeTags(data.tags);
  if (data.dueDate) data.dueDate = new Date(data.dueDate);
  if (data.reminderAt) data.reminderAt = new Date(data.reminderAt);
  const note = await Note.create(data);
  res.status(201).json(note);
});

// Update
router.patch('/:id', async (req, res) => {
  const parsed = partialSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  const update = { ...parsed.data };
  if (update.tags) update.tags = sanitizeTags(update.tags);
  if (update.dueDate) update.dueDate = new Date(update.dueDate);
  if (update.dueDate === null) update.dueDate = null;
  if (update.reminderAt) update.reminderAt = new Date(update.reminderAt);
  if (update.reminderAt === null) update.reminderAt = null;

  const before = await Note.findOne({ _id: req.params.id, owner: req.user._id });
  if (!before) return res.status(404).json({ error: 'Not found' });

  const note = await Note.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, update, { new: true, runValidators: true });
  if (!note) return res.status(404).json({ error: 'Not found' });

  // Snapshot only when the meaningful content changed (pin/archive toggles
  // should not fill the history).
  const contentChanged = ['title', 'content', 'category', 'colour', 'status']
    .some((field) => update[field] !== undefined && String(update[field]) !== String(before[field] ?? ''))
    || (update.tags !== undefined && JSON.stringify(update.tags) !== JSON.stringify(before.tags || []))
    || (update.dueDate !== undefined && String(update.dueDate ?? '') !== String(before.dueDate ?? ''));

  if (contentChanged) {
    await NoteVersion.create({
      owner: req.user._id,
      note: before._id,
      title: before.title,
      content: before.content,
      category: before.category,
      tags: before.tags,
      colour: before.colour,
      status: before.status,
      dueDate: before.dueDate,
      snapshottedAt: new Date(),
    });
    const stale = await NoteVersion.find({ note: before._id, owner: req.user._id })
      .sort({ snapshottedAt: -1 })
      .skip(25)
      .select('_id');
    if (stale.length) await NoteVersion.deleteMany({ _id: { $in: stale.map((v) => v._id) } });
  }

  res.json(note);
});

// Version history
router.get('/:id/versions', async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, owner: req.user._id }).select('_id');
  if (!note) return res.status(404).json({ error: 'Not found' });
  const versions = await NoteVersion.find({ note: note._id, owner: req.user._id }).sort({ snapshottedAt: -1 });
  res.json(versions);
});

// Restore a version
router.post('/:id/versions/:versionId/restore', async (req, res) => {
  const version = await NoteVersion.findOne({ _id: req.params.versionId, note: req.params.id, owner: req.user._id });
  if (!version) return res.status(404).json({ error: 'Not found' });
  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id },
    {
      title: version.title,
      content: version.content,
      category: version.category,
      tags: version.tags,
      colour: version.colour,
      status: version.status,
      dueDate: version.dueDate,
    },
    { new: true, runValidators: true },
  );
  if (!note) return res.status(404).json({ error: 'Not found' });
  res.json(note);
});

// Soft delete
router.delete('/:id', async (req, res) => {
  const note = await Note.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, { trashed: true, pinned: false }, { new: true });
  if (!note) return res.status(404).json({ error: 'Not found' });
  res.json(note);
});

// Restore
router.post('/:id/restore', async (req, res) => {
  const note = await Note.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, { trashed: false }, { new: true });
  if (!note) return res.status(404).json({ error: 'Not found' });
  res.json(note);
});

// Purge
router.delete('/:id/purge', async (req, res) => {
  const r = await Note.deleteOne({ _id: req.params.id, owner: req.user._id });
  if (!r.deletedCount) return res.status(404).json({ error: 'Not found' });
  await Promise.all([
    NoteVersion.deleteMany({ note: req.params.id, owner: req.user._id }),
    Attachment.deleteMany({ note: req.params.id, owner: req.user._id }),
  ]);
  res.json({ ok: true });
});

export default router;
