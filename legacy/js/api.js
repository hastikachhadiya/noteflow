/**
 * api.js — tiny REST client for the bundled Express API (server/).
 *
 * Only the pieces the static UI actually uses are wrapped here. Notes remain
 * local-first (localStorage) for now; authentication talks to the real server
 * so the React client can reuse exactly this contract.
 *
 * The server base URL can be overridden in localStorage under
 * `noteflow:apiBase` (Settings → AI already stores a backend URL there too).
 */
const LS = {
  base: 'noteflow:apiBase',
  user: 'noteflow:user',
};

export const DEFAULT_API_BASE = 'http://localhost:5000';

export class ApiError extends Error {
  constructor(message, status = 0, body = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export function getApiBase() {
  const stored = (localStorage.getItem(LS.base) || '').trim();
  return (stored || DEFAULT_API_BASE).replace(/\/$/, '');
}

export function setApiBase(url) {
  const value = String(url || '').trim();
  if (value) localStorage.setItem(LS.base, value.replace(/\/$/, ''));
  else localStorage.removeItem(LS.base);
}

async function request(path, { method = 'GET', body, timeout = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      method,
      credentials: 'include',
      signal: controller.signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') throw new ApiError('The API server took too long to respond.', 0);
    throw new ApiError(`Cannot reach the API server at ${getApiBase()}.`, 0);
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  health: () => request('/api/health'),

  signup: (payload) => request('/api/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me', { timeout: 5000 }),

  notes: {
    list: (query = {}) => {
      const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')).toString();
      return request(`/api/notes${qs ? `?${qs}` : ''}`);
    },
    counts: () => request('/api/notes/counts'),
    get: (id) => request(`/api/notes/${id}`),
    create: (note) => request('/api/notes', { method: 'POST', body: note }),
    update: (id, patch) => request(`/api/notes/${id}`, { method: 'PATCH', body: patch }),
    trash: (id) => request(`/api/notes/${id}`, { method: 'DELETE' }),
    restore: (id) => request(`/api/notes/${id}/restore`, { method: 'POST' }),
    purge: (id) => request(`/api/notes/${id}/purge`, { method: 'DELETE' }),
    emptyTrash: () => request('/api/notes/empty-trash', { method: 'POST' }),
    exportAll: () => request('/api/notes/export'),
    importAll: (notes, mode = 'merge') => request('/api/notes/import', { method: 'POST', body: { notes, mode } }),
  },
};

/* ---------------------------------------------------------------- */
/* Session (mirrors the httpOnly cookie so the UI can render a name) */
/* ---------------------------------------------------------------- */

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(LS.user) || 'null');
  } catch {
    return null;
  }
}

export function saveSession(user) {
  if (user) localStorage.setItem(LS.user, JSON.stringify(user));
  else localStorage.removeItem(LS.user);
  return user;
}

export async function clearSession() {
  try {
    await api.logout();
  } catch {
    /* ignore — clear locally regardless */
  }
  localStorage.removeItem(LS.user);
}

/** Verify the cookie with the server; clears stale local state. */
export async function refreshSession() {
  try {
    const { user } = await api.me();
    return saveSession(user);
  } catch (err) {
    if (err.status === 401) saveSession(null);
    return null;
  }
}
