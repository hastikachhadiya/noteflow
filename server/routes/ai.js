import { Router } from 'express';
import { z } from 'zod';
import Note from '../models/Note.js';
import { requireAuth } from '../middleware/auth.js';
import { chat, safeJson } from '../services/deepseek.js';

const router = Router();
router.use(requireAuth);

async function loadNote(req, res) {
  const note = await Note.findOne({ _id: req.params.id || req.body?.noteId, owner: req.user._id });
  if (!note) { res.status(404).json({ error: 'Note not found' }); return null; }
  return note;
}

// Summarize a note
router.post('/summarize', async (req, res) => {
  const note = await loadNote(req, res);
  if (!note) return;
  const content = await chat([
    { role: 'system', content: 'You summarize notes concisely in 2-4 sentences. Output only the summary.' },
    { role: 'user', content: `Title: ${note.title}\n\n${note.content}` },
  ]);
  res.json({ summary: content.trim() });
});

// Auto-tags
router.post('/auto-tags', async (req, res) => {
  const note = req.body?.noteId ? await loadNote(req, res) : null;
  if (req.body?.noteId && !note) return;
  const text = note ? `${note.title}\n${note.content}` : String(req.body?.content || '');
  const raw = await chat([
    { role: 'system', content: 'You suggest 3-5 short tags (2-20 chars, lowercase, no duplicates) for a note. Reply ONLY as JSON: {"tags":["tag1",...]}' },
    { role: 'user', content: text },
  ], { json: true });
  const parsed = safeJson(raw);
  const tags = Array.isArray(parsed?.tags) ? parsed.tags.filter((t) => typeof t === 'string').map((t) => t.trim().toLowerCase().slice(0, 20)).filter((t) => t.length >= 2).slice(0, 5) : [];
  res.json({ tags });
});

// Improve writing
router.post('/improve', async (req, res) => {
  const content = String(req.body?.content || '');
  if (!content.trim()) return res.status(400).json({ error: 'content required' });
  const improved = await chat([
    { role: 'system', content: 'You improve the writing of a note: fix grammar, clarity and flow while preserving meaning and markdown formatting. Output only the improved text.' },
    { role: 'user', content },
  ]);
  res.json({ improved: improved.trim() });
});

// Action items
router.post('/action-items', async (req, res) => {
  const note = req.body?.noteId ? await loadNote(req, res) : null;
  if (req.body?.noteId && !note) return;
  const text = note ? `${note.title}\n${note.content}` : String(req.body?.content || '');
  const raw = await chat([
    { role: 'system', content: 'Extract actionable to-do items from the note. Reply ONLY as JSON: {"items":["item1",...]}' },
    { role: 'user', content: text },
  ], { json: true });
  const parsed = safeJson(raw);
  const items = Array.isArray(parsed?.items) ? parsed.items.filter((x) => typeof x === 'string').map((x) => x.trim()).filter(Boolean) : [];
  res.json({ items });
});

// Chat with notes
router.post('/chat', async (req, res) => {
  const schema = z.object({ messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })), noteIds: z.array(z.string()).optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request' });
  let context = '';
  if (parsed.data.noteIds?.length) {
    const notes = await Note.find({ _id: { $in: parsed.data.noteIds }, owner: req.user._id });
    context = notes.map((n) => `### ${n.title}\n${n.content}`).join('\n\n');
  } else {
    const notes = await Note.find({ owner: req.user._id, trashed: false }).limit(20);
    context = notes.map((n) => `### ${n.title}\n${n.content}`).join('\n\n');
  }
  const messages = [
    { role: 'system', content: `You are a helpful assistant for the user's notes. Answer questions using the note context below. If the answer isn't in the notes, say so.\n\nNOTES:\n${context}` },
    ...parsed.data.messages,
  ];
  const reply = await chat(messages);
  res.json({ reply: reply.trim() });
});

// Any rejection above becomes a JSON error (Express 5 forwards async errors).
router.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.code === 'AI_NOT_CONFIGURED') {
    return res.status(503).json({ error: 'AI is not configured' });
  }
  console.error('[ai] provider error:', err.message);
  return res.status(502).json({ error: 'AI provider request failed' });
});

export default router;
