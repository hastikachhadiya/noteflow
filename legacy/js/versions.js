/**
 * versions.js — note version history (localStorage).
 * The data layer only; the modal UI lives in version-ui.js.
 */
import { read, write } from './storage.js';

const KEY = 'versions';
const LIMIT = 25;

function uid() {
  return crypto.randomUUID?.() ?? `v-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function all() {
  const map = read(KEY, {});
  return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
}

function persist(map) {
  write(KEY, map);
}

function same(a, b) {
  return a.title === b.title
    && a.content === b.content
    && a.category === b.category
    && a.dueDate === b.dueDate
    && JSON.stringify(a.tags || []) === JSON.stringify(b.tags || []);
}

/** Snapshot the note before it is changed. */
export function recordVersion(note) {
  if (!note || !note.id) return;
  const snap = {
    id: uid(),
    at: Date.now(),
    title: note.title || '',
    content: note.content || '',
    category: note.category || 'Personal',
    tags: [...(note.tags || [])],
    colour: note.colour || 'emerald',
    dueDate: note.dueDate ?? null,
    status: note.status || 'todo',
  };
  const map = all();
  const list = map[note.id] || [];
  if (list[0] && same(list[0], snap)) return; // no duplicate consecutive snapshots
  list.unshift(snap);
  map[note.id] = list.slice(0, LIMIT);
  persist(map);
}

export function listVersions(noteId) {
  return [...(all()[noteId] || [])];
}

export function countVersions(noteId) {
  return (all()[noteId] || []).length;
}

export function deleteVersion(noteId, versionId) {
  const map = all();
  if (!map[noteId]) return;
  map[noteId] = map[noteId].filter((v) => v.id !== versionId);
  if (!map[noteId].length) delete map[noteId];
  persist(map);
}

export function clearVersions(noteId) {
  const map = all();
  delete map[noteId];
  persist(map);
}

export function clearAllVersions() {
  persist({});
}

/** Convert a stored version into a note patch (safe fields only). */
export function versionPatch(version) {
  if (!version) return null;
  return {
    title: version.title,
    content: version.content,
    category: version.category,
    tags: [...(version.tags || [])],
    colour: version.colour,
    dueDate: version.dueDate,
    status: version.status,
  };
}
