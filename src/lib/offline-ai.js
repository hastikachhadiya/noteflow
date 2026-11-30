import { isOverdue, noteId } from './utils';

const firstSentence = (text = '') => {
  const clean = text.replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim();
  const match = clean.match(/^.{0,180}?[.!?](\s|$)/);
  return (match ? match[0] : clean.slice(0, 180)).trim();
};

const bullets = (text = '') => text
  .split(/\n+/)
  .map((line) => line.replace(/^\s*[-*+]\s+|^\s*\d+\.\s+/, '').trim())
  .filter((line) => line.length > 3);

/** Small deterministic assistant used when no AI provider is configured. */
export function offlineReply(prompt, notes) {
  const p = prompt.toLowerCase().trim();
  const active = notes.filter((n) => !n.archived && !n.trashed);

  if (/overdue|late/.test(p)) {
    const overdue = active.filter(isOverdue);
    return overdue.length
      ? `Overdue notes (${overdue.length}):\n${overdue.map((n) => `• ${n.title}`).join('\n')}`
      : 'Nothing is overdue. Nice work!';
  }

  if (/task|todo|to-do|open/.test(p)) {
    const open = active.filter((n) => (n.status || 'todo') !== 'done');
    return open.length
      ? `Open tasks (${open.length}):\n${open.map((n) => `• ${n.title}`).join('\n')}`
      : 'No open tasks. Everything is done.';
  }

  if (/summar/.test(p)) {
    if (!active.length) return 'You have no notes to summarize yet.';
    return `Summary of your recent notes\n${active.slice(0, 6).map((n) => `• ${n.title} — ${firstSentence(n.content)}`).join('\n')}`;
  }

  if (/key ?points|keypoints/.test(p)) {
    const points = active.flatMap((n) => bullets(n.content).slice(0, 2).map((line) => `${n.title}: ${line}`)).slice(0, 8);
    return points.length ? `Key points\n${points.map((x) => `• ${x}`).join('\n')}` : 'No content to extract key points from.';
  }

  if (/translat/.test(p)) {
    if (/good morning/i.test(p)) return 'Spanish: “Buenos días”.';
    return 'Translation needs an AI provider. Add DEEPSEEK_API_KEY on the server for full translations.';
  }

  if (/plan|schedule|today/.test(p)) {
    const due = active.filter((n) => n.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 5);
    return due.length
      ? `Upcoming by due date\n${due.map((n) => `• ${n.title}`).join('\n')}`
      : 'Nothing scheduled. Use the Daily Planner to block time.';
  }

  const words = p.split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  const matches = active.filter((n) => {
    const hay = `${n.title} ${n.content} ${(n.tags || []).join(' ')}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  });

  if (matches.length) {
    return `I found ${matches.length} matching note(s):\n${matches.slice(0, 6).map((n) => `• ${n.title} (${noteId(n)})`).join('\n')}\n\nOpen a note to see the details.`;
  }

  return 'I am running in offline mode, so I can summarize notes, list tasks, find overdue notes and search your notes. Connect an AI key on the server for full chat.';
}
