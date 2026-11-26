/**
 * analytics.js — pure derivations for the dashboard (no DOM, no storage).
 */
import { CATEGORIES, STATUSES, isOverdue } from './notes.js';

export function wordCount(text = '') {
  return (String(text).trim().match(/\S+/g) || []).length;
}

export function computeStats(notes = []) {
  const active = notes.filter((n) => !n.trashed && !n.archived);
  const done = active.filter((n) => n.status === 'done');
  const doing = active.filter((n) => n.status === 'doing');
  const todo = active.filter((n) => (n.status || 'todo') === 'todo');
  const overdue = active.filter((n) => n.dueDate && isOverdue(n.dueDate) && n.status !== 'done');
  const reminders = active.filter((n) => n.reminderAt);
  const attachments = active.reduce((sum, n) => sum + (n.attachments?.length || 0), 0);
  const totalWords = active.reduce((sum, n) => sum + wordCount(n.content), 0);
  const tagSet = new Set(active.flatMap((n) => n.tags || []));

  const byCategory = CATEGORIES.map((c) => ({
    label: c,
    value: active.filter((n) => n.category === c).length,
  }));
  const byStatus = STATUSES.map((s) => ({
    id: s.id,
    label: s.label,
    value: active.filter((n) => (n.status || 'todo') === s.id).length,
  }));

  return {
    active: active.length,
    done: done.length,
    doing: doing.length,
    todo: todo.length,
    overdue: overdue.length,
    reminders: reminders.length,
    attachments,
    words: totalWords,
    tags: tagSet.size,
    completion: active.length ? Math.round((done.length / active.length) * 100) : 0,
    byCategory,
    byStatus,
    activity: activitySeries(notes, 14),
  };
}

/** Count of notes created/updated per day for the last `days` days. */
export function activitySeries(notes = [], days = 14) {
  const out = [];
  const day = 86_400_000;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i -= 1) {
    const from = start.getTime() - i * day;
    const to = from + day;
    const created = notes.filter((n) => n.createdAt >= from && n.createdAt < to).length;
    const updated = notes.filter((n) => n.updatedAt >= from && n.updatedAt < to).length;
    out.push({
      date: new Date(from),
      label: new Date(from).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      created,
      updated,
    });
  }
  return out;
}
