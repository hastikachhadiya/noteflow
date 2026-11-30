/**
 * ai.js — AI assistant engine.
 *
 * Three modes, tried in order:
 *   1. "server"  → the bundled Express server's stateless /api/assistant/complete
 *                  proxy (holds DEEPSEEK_API_KEY server-side — recommended).
 *   2. "direct"  → an OpenAI-compatible endpoint called with a user API key
 *                  stored only in this browser (for self-hosted proxies).
 *   3. "local"   → an offline heuristic engine so the app always works.
 *
 * The public feature functions never throw: they fall back to the local engine.
 */

const LS = {
  backend: 'noteflow:aiBackend',
  key: 'noteflow:aiKey',
  providerBase: 'noteflow:aiProviderBase',
  model: 'noteflow:aiModel',
  legacyBackend: 'noteflow:apiBase',
};

const DEFAULTS = {
  providerBase: 'https://api.deepseek.com',
  model: 'deepseek-chat',
};

let detectedBackend = '';
let backendAi = null; // null = unknown, true = health says AI is configured
let detection = null;

function read(key, fallback = '') {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : v;
  } catch { return fallback; }
}

export function aiConfig() {
  return {
    backend: (read(LS.backend, '') || read(LS.legacyBackend, '')).trim(),
    key: read(LS.key, '').trim(),
    providerBase: (read(LS.providerBase, DEFAULTS.providerBase) || DEFAULTS.providerBase).trim(),
    model: (read(LS.model, DEFAULTS.model) || DEFAULTS.model).trim(),
  };
}

export function saveAiConfig({ backend = '', key = '', providerBase = '', model = '' } = {}) {
  try {
    localStorage.setItem(LS.backend, backend.trim());
    localStorage.setItem(LS.key, key.trim());
    localStorage.setItem(LS.providerBase, (providerBase || DEFAULTS.providerBase).trim());
    localStorage.setItem(LS.model, (model || DEFAULTS.model).trim());
  } catch { /* ignore */ }
  detectedBackend = '';
  backendAi = null;
  detection = null;
}

export function clearAiConfig() {
  try {
    Object.values(LS).forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
  detectedBackend = '';
  backendAi = null;
  detection = null;
}

/** 'server' | 'direct' | 'local' based on configuration. */
export function aiMode() {
  const c = aiConfig();
  if (c.backend) return backendAi === false ? (c.key ? 'direct' : 'local') : 'server';
  if (c.key) return 'direct';
  return 'local';
}

/** Probe the configured backend once; resolves 'server' | 'direct' | 'local'. */
export function resolveAiStatus() {
  if (detection) return detection;
  const c = aiConfig();
  // Never probe an unconfigured backend — avoids noise from unrelated services.
  if (!c.backend) {
    detection = Promise.resolve(c.key ? 'direct' : 'local');
    return detection;
  }
  const base = c.backend.replace(/\/$/, '');
  detection = fetch(`${base}/api/health`)
    .then(async (res) => {
      if (!res.ok) return c.key ? 'direct' : 'local';
      const data = await res.json().catch(() => ({}));
      // The server reports whether it has a provider key; without one every
      // completion would fail with 503, so stay offline instead.
      backendAi = data?.ai !== false;
      if (!backendAi) return c.key ? 'direct' : 'local';
      detectedBackend = base;
      return c.key ? 'direct' : 'server';
    })
    .catch(() => (c.key ? 'direct' : 'local'));
  return detection;
}

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

function effectiveBackend() {
  if (backendAi === false) return '';
  const c = aiConfig();
  return (c.backend || detectedBackend || '').replace(/\/$/, '');
}

async function viaBackend(messages, { json = false, temperature = 0.4 } = {}) {
  if (backendAi === false) return null;
  const base = effectiveBackend();
  if (!base) return null;
  try {
    const res = await fetch(`${base}/api/assistant/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ messages, json, temperature }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.content === 'string' && data.content.trim() ? data.content.trim() : null;
  } catch {
    return null;
  }
}

async function viaProvider(messages, { json = false, temperature = 0.4 } = {}) {
  const c = aiConfig();
  if (!c.key) return null;
  try {
    const res = await fetch(`${c.providerBase.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.key}` },
      body: JSON.stringify({
        model: c.model,
        messages,
        temperature,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content.trim() : null;
  } catch {
    return null;
  }
}

/** Returns the model text, or null when no real provider is available. */
async function complete(messages, opts = {}) {
  const backendResult = await viaBackend(messages, opts);
  if (backendResult) return backendResult;
  return viaProvider(messages, opts);
}

/** Test the configured provider. Returns { ok, mode, detail }. */
export async function testAiConnection() {
  const c = aiConfig();
  if (c.backend) {
    try {
      const res = await fetch(`${c.backend.replace(/\/$/, '')}/api/health`);
      if (res.ok) {
        const health = await res.json().catch(() => ({}));
        if (health?.ai === false) {
          backendAi = false;
          return { ok: false, mode: 'server', detail: 'Server reachable, but DEEPSEEK_API_KEY is not set on the server.' };
        }
        backendAi = true;
        detectedBackend = c.backend.replace(/\/$/, '');
        const text = await viaBackend([
          { role: 'system', content: 'Reply with the single word: OK' },
          { role: 'user', content: 'ping' },
        ], { temperature: 0 });
        if (text) return { ok: true, mode: 'server', detail: text.slice(0, 80) };
        return { ok: false, mode: 'server', detail: 'Server reachable, but the AI provider rejected the request. Check DEEPSEEK_API_KEY.' };
      }
      return { ok: false, mode: 'server', detail: `Server responded ${res.status}.` };
    } catch {
      return { ok: false, mode: 'server', detail: 'Could not reach the backend URL.' };
    }
  }
  if (c.key) {
    const text = await viaProvider([
      { role: 'system', content: 'Reply with the single word: OK' },
      { role: 'user', content: 'ping' },
    ], { temperature: 0 });
    return text
      ? { ok: true, mode: 'direct', detail: text.slice(0, 80) }
      : { ok: false, mode: 'direct', detail: 'Provider rejected the request (check key, URL and model; browser CORS may also block it).' };
  }
  return { ok: false, mode: 'local', detail: 'No AI provider configured — using the offline engine.' };
}

/* ------------------------------------------------------------------ */
/* Local helpers (offline fallback)                                    */
/* ------------------------------------------------------------------ */

const STOPWORDS = new Set(('a,an,and,are,as,at,be,but,by,for,from,has,have,he,her,his,i,if,in,into,is,it,its,me,my,no,not,of,on,or,our,out,she,so,that,the,their,them,then,there,these,they,this,to,up,was,we,were,what,when,where,which,who,why,will,with,you,your,im,ive,dont,doesnt,cant,wont,just,also,very,can,could,should,would,about,after,before,over,under,more,most,some,any,all,each,how,now,get,got,make,made,use,used,new,one,two').split(','));

function words(text) {
  return (String(text || '').toLowerCase().match(/[a-z][a-z0-9'-]+/g) || [])
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}
function sentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12);
}
function freqMap(list) {
  const m = new Map();
  for (const w of list) m.set(w, (m.get(w) || 0) + 1);
  return m;
}
function safeJson(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch { /* continue */ }
  const match = String(text).match(/\{[\s\S]*\}/);
  if (match) { try { return JSON.parse(match[0]); } catch { /* continue */ } }
  return null;
}
function stripMd(text) {
  return String(text || '').replace(/[#>*_`]/g, '').replace(/\s+/g, ' ').trim();
}

function ymd(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}
function todayLabel() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
}
function inferDueDate(text) {
  const q = String(text || '').toLowerCase();
  if (/\bday after tomorrow\b/.test(q)) return ymd(addDays(2));
  if (/\btomorrow\b/.test(q)) return ymd(addDays(1));
  if (/\btoday\b/.test(q)) return ymd(new Date());
  if (/\bnext week\b/.test(q)) return ymd(addDays(7));
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const idx = days.findIndex((d) => new RegExp(`\\b${d}\\b`).test(q));
  if (idx >= 0) {
    const now = new Date();
    let diff = (idx - now.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    return ymd(addDays(diff));
  }
  return null;
}

function localSummarize(text) {
  const clean = String(text || '').trim();
  if (!clean) return 'Nothing to summarize yet — add some content first.';
  const sents = sentences(clean);
  if (sents.length <= 2) return clean;
  const freq = freqMap(words(clean));
  return sents
    .map((s, i) => ({ s, i, score: words(s).reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.sqrt(words(s).length || 1) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s)
    .join(' ');
}

const TAG_STOPWORDS = new Set(['create', 'note', 'notes', 'make', 'add', 'write', 'draft', 'about', 'please',
  'tomorrow', 'today', 'yesterday', 'next', 'week', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday',
  'saturday', 'sunday', 'new', 'want', 'need', 'help']);

function localTags(text, existing = []) {
  const skip = new Set(existing.map((t) => String(t).toLowerCase()));
  return [...freqMap(words(text)).entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => w.replace(/['’]/g, '').slice(0, 20))
    .filter((w) => w.length >= 2 && w.length <= 20 && !skip.has(w) && !TAG_STOPWORDS.has(w))
    .filter((w, i, arr) => arr.indexOf(w) === i)
    .slice(0, 5);
}

const SIMPLE_FIXES = [
  [/\bdont\b/gi, "don't"], [/\bcant\b/gi, "can't"], [/\bwont\b/gi, "won't"], [/\bim\b/gi, "I'm"],
  [/\bive\b/gi, "I've"], [/\bdoesnt\b/gi, "doesn't"], [/\bdidnt\b/gi, "didn't"], [/\bisnt\b/gi, "isn't"],
  [/\bwasnt\b/gi, "wasn't"], [/\bwerent\b/gi, "weren't"], [/\bwouldnt\b/gi, "wouldn't"],
  [/\bcouldnt\b/gi, "couldn't"], [/\bshouldnt\b/gi, "shouldn't"], [/\bhavent\b/gi, "haven't"],
  [/\bhasnt\b/gi, "hasn't"], [/\bthats\b/gi, "that's"], [/\bteh\b/gi, 'the'], [/\brecieve\b/gi, 'receive'],
];

function localImprove(text) {
  let out = String(text || '');
  for (const [re, to] of SIMPLE_FIXES) out = out.replace(re, to);
  return out
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, '').replace(/[ \t]{2,}/g, ' '))
    .join('\n')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([.!?])([A-Za-z])/g, '$1 $2')
    .replace(/\bi\b/g, 'I')
    .replace(/(^|\n)([a-z])/g, (_, p, c) => `${p}${c.toUpperCase()}`)
    .replace(/([.!?]\s+)([a-z])/g, (_, p, c) => `${p}${c.toUpperCase()}`);
}

function localShorten(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (clean.length <= 160) return clean;
  const sents = sentences(clean);
  if (sents.length <= 1) return `${clean.slice(0, 200).replace(/\s+\S*$/, '')}…`;
  const freq = freqMap(words(clean));
  const budget = Math.max(140, Math.floor(clean.length * 0.4));
  const scored = sents.map((s, i) => ({
    s, i,
    score: words(s).reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.sqrt(words(s).length || 1),
  })).sort((a, b) => b.score - a.score);

  const chosen = new Set();
  let len = 0;
  for (const x of scored) {
    if (chosen.size && len + x.s.length > budget) continue;
    chosen.add(x.i);
    len += x.s.length;
    if (len >= budget) break;
  }
  const out = sents.filter((_, i) => chosen.has(i)).join(' ');
  const result = out.length && out.length < clean.length ? out : `${clean.slice(0, budget).replace(/\s+\S*$/, '')}…`;
  return result.replace(/\bi\b/g, 'I').replace(/^([a-z])/, (c) => c.toUpperCase());
}

function localKeyPoints(text) {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const freq = freqMap(words(clean));
  return sentences(clean)
    .map((s, i) => ({
      s, i,
      score: words(s).reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.sqrt(words(s).length || 1),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .sort((a, b) => a.i - b.i)
    .map((x) => {
      const s = x.s.replace(/^[-*•\d.)\s]+/, '').trim().replace(/\bi\b/g, 'I');
      return s.charAt(0).toUpperCase() + s.slice(1);
    })
    .filter(Boolean);
}

function localActionItems(text) {
  const out = [];
  const seen = new Set();
  const push = (s) => {
    const v = String(s).replace(/^[-*•\d.)\s[\]]+/, '').replace(/\s+/g, ' ').trim();
    const key = v.toLowerCase();
    if (v.length >= 3 && v.length <= 200 && !seen.has(key)) { seen.add(key); out.push(v); }
  };
  for (const raw of String(text || '').split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[-*•]\s+/.test(line) || /^\[[ xX]\]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) { push(line); continue; }
    if (/\b(todo|to-do|remember to|need to|must|should|don't forget|dont forget|action item|next step)\b/i.test(line)) push(line);
  }
  return out.slice(0, 12);
}

function localGenerate(prompt) {
  const raw = String(prompt || '').trim();
  const cleaned = stripMd(raw)
    .replace(/^(please\s+)?(create|make|add|write|draft|new)\s+(a\s+|an\s+)?note\s*(about|on|for|to|regarding)?\s*/i, '')
    .replace(/^note:\s*/i, '')
    .trim() || raw;

  let title = cleaned.split(/[.\n]/)[0].trim().slice(0, 80);
  if (!title) title = 'New note';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  const lower = raw.toLowerCase();
  const category = /work|meeting|project|deadline|client|office|sprint/.test(lower) ? 'Work'
    : /buy|shop|grocery|order|price|milk|list/.test(lower) ? 'Shopping'
      : /idea|brainstorm|concept|maybe|plan/.test(lower) ? 'Ideas' : 'Personal';

  const items = localActionItems(cleaned);
  const content = items.length
    ? `${cleaned}\n\n## Action items\n${items.map((i) => `- [ ] ${i}`).join('\n')}`
    : cleaned;

  return {
    title,
    content,
    category,
    tags: localTags(raw),
    status: 'todo',
    dueDate: inferDueDate(raw),
  };
}

function isLate(note) {
  if (!note.dueDate) return false;
  const [y, m, d] = String(note.dueDate).split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59) < new Date() && note.status !== 'done';
}

function poolFor(notes, q) {
  let pool = notes.filter((n) => !n.trashed && !n.archived);
  const cat = q.match(/\b(personal|work|ideas|shopping)\b/);
  if (cat) pool = pool.filter((n) => String(n.category || '').toLowerCase() === cat[1]);
  return pool;
}

function listNotes(items, empty) {
  if (!items.length) return empty;
  return items.slice(0, 8)
    .map((n) => `• **${n.title || 'Untitled'}**${n.status === 'doing' ? ' _(in progress)_' : ''}`)
    .join('\n');
}

function localChat(last, notes) {
  const q = last.toLowerCase();
  const pool = poolFor(notes, q);

  if (/\b(overdue|late)\b/.test(q)) return `**Overdue notes**\n${listNotes(pool.filter(isLate), 'Nothing is overdue. 🎉')}`;
  if (/\b(reminder|reminders|upcoming|schedule[sd]?)\b/.test(q)) {
    const items = pool.filter((n) => n.reminderAt).sort((a, b) => new Date(a.reminderAt) - new Date(b.reminderAt));
    const body = items.length
      ? items.slice(0, 8).map((n) => `• **${n.title || 'Untitled'}** — ${new Date(n.reminderAt).toLocaleString()}`).join('\n')
      : 'No reminders scheduled.';
    return `**Upcoming reminders**\n${body}`;
  }
  const todayKey = ymd(new Date());
  const targetDate = /\btomorrow\b/.test(q) ? ymd(addDays(1)) : /\btoday\b/.test(q) ? todayKey : null;
  if (targetDate && !/\b(task|tasks|todo|open|progress)\b/.test(q)) {
    const items = pool.filter((n) => n.dueDate === targetDate
      || (n.reminderAt && ymd(new Date(n.reminderAt)) === targetDate));
    const label = targetDate === todayKey ? 'Today' : 'Tomorrow';
    return `**${label} (${items.length})**\n${listNotes(items, `Nothing scheduled for ${label.toLowerCase()}.`)}`;
  }
  if (/\b(task|tasks|todo|to-do|open|doing|progress)\b/.test(q)) {
    const items = pool.filter((n) => ['todo', 'doing'].includes(n.status || 'todo'));
    return `**Open tasks (${items.length})**\n${listNotes(items, 'You have no open tasks. ✅')}`;
  }
  if (/\b(summ|summary|summarise|summarize|overview|brief)\b/.test(q)) {
    const items = [...pool].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
    if (!items.length) return 'There are no notes to summarise yet.';
    return `**Summary of your recent notes**\n${items.map((n) => {
      const snippet = stripMd(n.content).slice(0, 120);
      return `• **${n.title || 'Untitled'}**${snippet ? ` — ${snippet}${n.content.length > 120 ? '…' : ''}` : ''}`;
    }).join('\n')}`;
  }

  const terms = words(last);
  const ranked = pool
    .map((n) => {
      const title = String(n.title || '').toLowerCase();
      const tags = (n.tags || []).join(' ').toLowerCase();
      const body = String(n.content || '').toLowerCase();
      const score = terms.reduce((sum, t) => sum
        + (title.includes(t) ? 4 : 0)
        + (tags.includes(t) ? 3 : 0)
        + (body.includes(t) ? 1 : 0), 0);
      return { n, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (!ranked.length) {
    return "I couldn't find that in your notes. Try asking about tasks, overdue items, reminders, or a summary — or use keywords from a note.";
  }
  return ['Here is what I found in your notes:']
    .concat(ranked.map(({ n }) => {
      const snippet = stripMd(n.content).slice(0, 180);
      return `\n**${n.title || 'Untitled'}**${snippet ? ` — ${snippet}${n.content.length > 180 ? '…' : ''}` : ''}`;
    }))
    .join('\n');
}

/* ------------------------------------------------------------------ */
/* Public features                                                     */
/* ------------------------------------------------------------------ */

export async function summarize(text) {
  const live = await complete([
    { role: 'system', content: 'You summarize notes clearly. Give a 2–4 sentence summary, then any key facts/dates and action items as short bullets when present. Use Markdown. Output only the summary.' },
    { role: 'user', content: String(text || '') },
  ]);
  return live || localSummarize(text);
}

export async function suggestTags(text, existing = []) {
  const live = await complete([
    { role: 'system', content: 'Suggest 3–5 short tags (2–20 chars, lowercase, no duplicates) for a note. Reply ONLY as JSON: {"tags":["tag1","tag2"]}' },
    { role: 'user', content: String(text || '') },
  ], { json: true });
  const parsed = safeJson(live);
  if (Array.isArray(parsed?.tags)) {
    const tags = parsed.tags
      .filter((t) => typeof t === 'string')
      .map((t) => t.trim().toLowerCase().slice(0, 20))
      .filter((t) => t.length >= 2 && !existing.map((e) => e.toLowerCase()).includes(t));
    if (tags.length) return [...new Set(tags)].slice(0, 5);
  }
  return localTags(text, existing);
}

export async function improve(text) {
  const live = await complete([
    { role: 'system', content: 'Improve the writing of a note: fix grammar, clarity and flow while preserving meaning and Markdown formatting. Output only the improved text.' },
    { role: 'user', content: String(text || '') },
  ]);
  return live || localImprove(text);
}

/** Grammar + spelling correction, preserving meaning and Markdown. */
export async function fixGrammar(text) {
  const live = await complete([
    { role: 'system', content: 'Correct the grammar, spelling and punctuation of the text. Preserve its meaning, tone, language and Markdown formatting. Output only the corrected text.' },
    { role: 'user', content: String(text || '') },
  ]);
  return live || localImprove(text);
}

/** Shorten text while keeping its key meaning. */
export async function shorten(text) {
  const live = await complete([
    { role: 'system', content: 'Shorten the text to roughly 40% of its length while keeping every key fact. Preserve the original language and Markdown. Output only the shortened text.' },
    { role: 'user', content: String(text || '') },
  ]);
  return live || localShorten(text);
}

/** Extract the most important key points as a short list. */
export async function keyPoints(text) {
  const live = await complete([
    { role: 'system', content: 'Extract the 3–5 most important key points from the text. Reply ONLY as JSON: {"points":["point1","point2"]}' },
    { role: 'user', content: String(text || '') },
  ], { json: true });
  const parsed = safeJson(live);
  const list = Array.isArray(parsed?.points) ? parsed.points : Array.isArray(parsed?.keyPoints) ? parsed.keyPoints : null;
  if (list) {
    const points = list.filter((x) => typeof x === 'string').map((x) => x.trim()).filter(Boolean).slice(0, 6);
    if (points.length) return points;
  }
  return localKeyPoints(text);
}

export async function actionItems(text) {
  const live = await complete([
    { role: 'system', content: 'Extract actionable to-do items from the note. Reply ONLY as JSON: {"items":["item1","item2"]}' },
    { role: 'user', content: String(text || '') },
  ], { json: true });
  const parsed = safeJson(live);
  if (Array.isArray(parsed?.items)) {
    const items = parsed.items.filter((x) => typeof x === 'string').map((x) => x.trim()).filter(Boolean).slice(0, 12);
    if (items.length) return items;
  }
  return localActionItems(text);
}

export async function analyze(text) {
  const live = await complete([
    { role: 'system', content: 'Analyze the note. Reply in concise Markdown with three short sections: **Key points**, **Sentiment**, **Suggested next steps**.' },
    { role: 'user', content: String(text || '') },
  ]);
  if (live) return live;
  const sents = sentences(text);
  const key = sents.slice(0, 3).map((s) => `• ${s}`).join('\n') || '• Not enough content to analyze.';
  const items = localActionItems(text);
  return `**Key points**\n${key}\n\n**Sentiment**\n${/great|good|happy|love|excited|done|win/i.test(text) ? 'Positive' : /bad|angry|sad|hate|problem|bug|late/i.test(text) ? 'Negative' : 'Neutral'}\n\n**Suggested next steps**\n${items.length ? items.map((i) => `• ${i}`).join('\n') : '• Add more detail to the note.'}`;
}

export async function translate(text, targetLanguage = 'Spanish') {
  const live = await complete([
    { role: 'system', content: `Translate the user's text into ${targetLanguage}. Preserve Markdown formatting. Output only the translation.` },
    { role: 'user', content: String(text || '') },
  ]);
  if (live) return live;
  return `_Translation needs a connected AI provider (Settings → AI Assistant). Original text:_\n\n${text}`;
}

/** Generate a structured note from a natural-language request. */
export async function generateNote(prompt) {
  const live = await complete([
    {
      role: 'system',
      content: `You create well-structured notes. Today is ${todayLabel()}. Reply ONLY as JSON with keys: "title" (string, max 100 chars), "content" (well-formatted Markdown with short headings and checklists where useful), "category" (one of Personal, Work, Ideas, Shopping), "tags" (array of max 5 short lowercase strings), "status" (one of todo, doing, done), "dueDate" (YYYY-MM-DD or null — infer it from "today", "tomorrow", "next week" or weekday names, otherwise null).`,
    },
    { role: 'user', content: String(prompt || '') },
  ], { json: true });
  const parsed = safeJson(live);
  if (parsed && typeof parsed.title === 'string' && typeof parsed.content === 'string') {
    const categories = ['Personal', 'Work', 'Ideas', 'Shopping'];
    return {
      title: parsed.title.trim().slice(0, 100) || 'New note',
      content: parsed.content,
      category: categories.includes(parsed.category) ? parsed.category : 'Personal',
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.filter((t) => typeof t === 'string').map((t) => t.trim().toLowerCase().slice(0, 20)).filter(Boolean).slice(0, 5)
        : [],
      status: ['todo', 'doing', 'done'].includes(parsed.status) ? parsed.status : 'todo',
      dueDate: typeof parsed.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dueDate) ? parsed.dueDate : null,
    };
  }
  return localGenerate(prompt);
}

/** Multi-turn chat grounded in the user's notes. */
export async function chat(messages, notes = []) {
  const trimmed = [...notes].slice(0, 20).map((n) => {
    const body = String(n.content || '').slice(0, 2000);
    return `### ${n.title || 'Untitled'} (${n.category || 'Personal'}${n.status ? `, ${n.status}` : ''}${n.dueDate ? `, due ${n.dueDate}` : ''})\n${body}`;
  }).join('\n\n');

  const system = [
    'You are NoteFlow\'s AI assistant. You help the user understand, organize and act on their notes.',
    `Today is ${todayLabel()} (India Standard Time).`,
    'Always reply in the same language the user writes in — English, Hindi, Gujarati, Marathi, Hinglish, etc.',
    'Be concise, practical and friendly. Use Markdown, and refer to notes by their exact titles.',
    'When the user asks for tasks or a plan, return a short checklist (- [ ] ...).',
    'If the answer is not in the notes, say so clearly instead of inventing facts.',
    trimmed ? `\nThe user's notes (${notes.length}):\n\n${trimmed}` : '\nThe user has no notes yet.',
  ].join('\n');

  const live = await complete([{ role: 'system', content: system }, ...messages], { temperature: 0.5 });
  if (live) return live;

  const last = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  return localChat(last, notes);
}
