/**
 * planner.js — daily planner entries, stored per date (YYYY-MM-DD).
 * Notes due / reminders on a day are shown separately by the page.
 */
import { read, write } from './storage.js';

const KEY = 'planner';

function uid() {
  return crypto.randomUUID?.() ?? `p-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function getPlanner() {
  const map = read(KEY, {});
  return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
}

function persist(map) {
  write(KEY, map);
}

export function getDay(date) {
  const items = getPlanner()[date];
  return Array.isArray(items) ? [...items].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')) : [];
}

export function addItem(date, { text, time = '' } = {}) {
  const value = String(text || '').trim();
  if (!value) return null;
  const map = getPlanner();
  const items = Array.isArray(map[date]) ? map[date] : [];
  const item = { id: uid(), text: value.slice(0, 200), time: String(time || '').slice(0, 5), done: false, createdAt: Date.now() };
  items.push(item);
  map[date] = items;
  persist(map);
  return item;
}

export function toggleItem(date, id) {
  const map = getPlanner();
  const items = map[date];
  if (!Array.isArray(items)) return;
  const item = items.find((x) => x.id === id);
  if (!item) return;
  item.done = !item.done;
  persist(map);
}

export function removeItem(date, id) {
  const map = getPlanner();
  if (!Array.isArray(map[date])) return;
  map[date] = map[date].filter((x) => x.id !== id);
  if (!map[date].length) delete map[date];
  persist(map);
}

export function clearDay(date) {
  const map = getPlanner();
  delete map[date];
  persist(map);
}

/** Carry unfinished items from the previous day into `date`. */
export function carryOver(date) {
  const map = getPlanner();
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() - 1);
  const pad = (n) => String(n).padStart(2, '0');
  const prev = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const pending = (map[prev] || []).filter((x) => !x.done);
  if (!pending.length) return 0;
  const target = Array.isArray(map[date]) ? map[date] : [];
  for (const item of pending) target.push({ ...item, id: uid(), done: false });
  map[date] = target;
  persist(map);
  return pending.length;
}
