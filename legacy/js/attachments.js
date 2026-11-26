/**
 * attachments.js — file storage for note attachments.
 * Files are kept in IndexedDB (not localStorage) so larger binaries work;
 * notes only store lightweight metadata ({ id, name, type, size }).
 */
const DB_NAME = 'noteflow-attachments';
const STORE = 'files';
const memory = new Map(); // fallback when IndexedDB is unavailable
let dbPromise = null;

function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export function newAttachmentId() {
  return crypto.randomUUID?.() ?? `a-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Persist a File/Blob and return its note metadata. */
export async function saveAttachment(file, id = newAttachmentId()) {
  const db = await openDb();
  if (db) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ blob: file, name: file.name, type: file.type }, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } else {
    memory.set(id, { blob: file, name: file.name, type: file.type });
  }
  return { id, name: file.name || 'file', type: file.type || '', size: file.size || 0 };
}

/** Read a stored attachment. Returns { blob, name, type } or null. */
export async function getAttachment(id) {
  const db = await openDb();
  if (db) {
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  }
  return memory.get(id) ?? null;
}

/** Remove an attachment by id (safe if it does not exist). */
export async function deleteAttachment(id) {
  const db = await openDb();
  if (db) {
    await new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }
  memory.delete(id);
}

export function formatBytes(bytes = 0) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

/** Download an attachment through a temporary object URL. */
export async function downloadAttachment(meta) {
  const rec = await getAttachment(meta.id);
  if (!rec?.blob) return false;
  const url = URL.createObjectURL(rec.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = meta.name || rec.name || 'attachment';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
