/** Thin REST client. Uses same-origin `/api` (Vite proxies it to the server in dev). */

export class ApiError extends Error {
  constructor(message, status = 0, body = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

const BASE = '';

async function request(path, { method = 'GET', body, timeout = 20000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      signal: controller.signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data);
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') throw new ApiError('The server took too long to respond.', 0);
    throw new ApiError('Cannot reach the server. Is the API running?', 0);
  } finally {
    clearTimeout(timer);
  }
}

const qs = (params) => {
  const entries = Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== '' && v !== 'all');
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

export const api = {
  health: () => request('/api/health', { timeout: 6000 }),

  signup: (payload) => request('/api/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me', { timeout: 6000 }),
  session: () => request('/api/auth/session', { timeout: 6000 }),

  notes: {
    list: (query = {}) => request(`/api/notes${qs(query)}`),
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

  versions: {
    list: (noteId) => request(`/api/notes/${noteId}/versions`),
    restore: (noteId, versionId) => request(`/api/notes/${noteId}/versions/${versionId}/restore`, { method: 'POST' }),
  },

  planner: {
    list: (from, to) => request(`/api/planner${qs({ from, to })}`),
    create: (task) => request('/api/planner', { method: 'POST', body: task }),
    update: (id, patch) => request(`/api/planner/${id}`, { method: 'PATCH', body: patch }),
    remove: (id) => request(`/api/planner/${id}`, { method: 'DELETE' }),
  },

  settings: {
    get: () => request('/api/settings'),
    update: (patch) => request('/api/settings', { method: 'PUT', body: patch }),
  },

  attachments: {
    upload: (noteId, file) => {
      const body = { name: file.name, type: file.type || 'application/octet-stream', size: file.size, data: file.data };
      return request(`/api/notes/${noteId}/attachments`, { method: 'POST', body, timeout: 60000 });
    },
    downloadUrl: (id) => `/api/attachments/${id}`,
    remove: (id) => request(`/api/attachments/${id}`, { method: 'DELETE' }),
  },

  assistant: (messages, opts = {}) => request('/api/assistant/complete', { method: 'POST', body: { messages, ...opts }, timeout: 60000 }),
};

/** Read a File as base64 without the data-URL prefix. */
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}
