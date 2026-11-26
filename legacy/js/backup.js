/**
 * backup.js — full NoteFlow backup & restore.
 * Captures every `noteflow:` key in localStorage (notes, versions,
 * planner, settings). Attachment blobs live in IndexedDB and are
 * referenced by metadata only; they stay on the device.
 */
const PREFIX = 'noteflow:';

export function collectBackup() {
  const data = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PREFIX)) data[key] = localStorage.getItem(key);
  }
  return {
    app: 'NoteFlow',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function downloadBackup() {
  const backup = collectBackup();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `noteflow-backup-${stamp}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return backup;
}

/** Validate + restore a backup file. Replaces all NoteFlow localStorage data. */
export async function restoreBackupFile(file) {
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!parsed || parsed.app !== 'NoteFlow' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('That is not a NoteFlow backup file.');
  }

  const entries = Object.entries(parsed.data)
    .filter(([key, value]) => key.startsWith(PREFIX) && typeof value === 'string');
  if (!entries.length) throw new Error('The backup contains no NoteFlow data.');

  // Replace all existing NoteFlow data.
  Object.keys(localStorage)
    .filter((key) => key.startsWith(PREFIX))
    .forEach((key) => localStorage.removeItem(key));
  for (const [key, value] of entries) localStorage.setItem(key, value);

  let notes = 0;
  try { notes = (JSON.parse(parsed.data[`${PREFIX}notes`] || '[]') || []).length; } catch { notes = 0; }
  return { keys: entries.length, notes };
}
