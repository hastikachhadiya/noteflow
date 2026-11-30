import { Router } from 'express';
import { z } from 'zod';
import Attachment from '../models/Attachment.js';
import Note from '../models/Note.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Keep attachments out of a global router.use(requireAuth): this router is
// mounted at /api, and a blanket guard would also 401 unrelated routes.
const auth = requireAuth;

// Keep payloads small enough for the 2 MB JSON limit (base64 inflates ~4/3).
const MAX_BYTES = 1_000_000;

const uploadSchema = z.object({
  name: z.string().trim().min(1).max(255),
  type: z.string().trim().max(120).optional(),
  size: z.number().int().nonnegative().max(MAX_BYTES),
  data: z.string().min(1),
});

async function ownNote(req, res) {
  const note = await Note.findOne({ _id: req.params.noteId, owner: req.user._id }).select('_id');
  if (!note) { res.status(404).json({ error: 'Not found' }); return null; }
  return note;
}

const meta = (a) => ({ _id: a._id, name: a.name, mime: a.mime, size: a.size, createdAt: a.createdAt });

// List metadata for a note
router.get('/notes/:noteId/attachments', auth, async (req, res) => {
  const note = await ownNote(req, res);
  if (!note) return;
  const items = await Attachment.find({ note: note._id, owner: req.user._id }).sort({ createdAt: 1 });
  res.json(items.map(meta));
});

// Upload (base64 JSON, 1 MB max)
router.post('/notes/:noteId/attachments', auth, async (req, res) => {
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
  const note = await ownNote(req, res);
  if (!note) return;

  const buffer = Buffer.from(parsed.data.data, 'base64');
  if (!buffer.length || buffer.length > MAX_BYTES) return res.status(413).json({ error: 'File too large (max 1 MB)' });

  const attachment = await Attachment.create({
    owner: req.user._id,
    note: note._id,
    name: parsed.data.name,
    mime: parsed.data.type || 'application/octet-stream',
    size: buffer.length,
    data: buffer,
  });
  res.status(201).json(meta(attachment));
});

// Download
router.get('/attachments/:id', auth, async (req, res) => {
  const attachment = await Attachment.findOne({ _id: req.params.id, owner: req.user._id });
  if (!attachment) return res.status(404).json({ error: 'Not found' });
  res.setHeader('Content-Type', attachment.mime || 'application/octet-stream');
  res.attachment(attachment.name);
  res.send(attachment.data);
});

router.delete('/attachments/:id', auth, async (req, res) => {
  const result = await Attachment.deleteOne({ _id: req.params.id, owner: req.user._id });
  if (!result.deletedCount) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

export default router;
