/**
 * notifications.js — browser notifications + reminder scheduling + the
 * navbar bell (upcoming/due reminders). Reminders live on note.reminderAt.
 */
import { getNotes } from './notes.js';
import { el, icons, toast } from './ui.js';

const NOTIFIED_KEY = 'noteflow:notified';
const CHECK_MS = 20_000;
let bellBtn = null;
let badge = null;
let panel = null;
let wrap = null;

function readNotified() {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch { return new Set(); }
}
function writeNotified(set) {
  try { localStorage.setItem(NOTIFIED_KEY, JSON.stringify([...set].slice(-500))); } catch { /* ignore */ }
}
function keyOf(note) { return `${note.id}@${note.reminderAt}`; }

/** All active notes that have a valid reminder, sorted soonest-first. */
export function reminders(notes = getNotes()) {
  return notes
    .filter((n) => !n.trashed && !n.archived && n.reminderAt)
    .map((n) => ({ note: n, at: new Date(n.reminderAt).getTime() }))
    .filter((x) => !Number.isNaN(x.at))
    .sort((a, b) => a.at - b.at);
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}

function fire(note, message) {
  toast(message, 'info');
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('NoteFlow reminder', {
        body: `${note.title || 'Untitled note'}${message && message !== note.title ? `\n${message}` : ''}`,
        tag: note.id,
      });
    } catch { /* some platforms block constructor — toast still shows */ }
  }
}

/** Check for due reminders, fire notifications, and refresh the bell. */
export function checkReminders() {
  const notified = readNotified();
  const now = Date.now();
  for (const { note, at } of reminders()) {
    const k = keyOf(note);
    if (at <= now && !notified.has(k)) {
      notified.add(k);
      fire(note, note.title || 'Untitled note');
    }
  }
  writeNotified(notified);
  updateBellBadge();
  if (panel && !panel.classList.contains('hidden')) renderPanel();
}

function dueSoonCount() {
  const soon = Date.now() + 24 * 60 * 60 * 1000;
  return reminders().filter(({ at }) => at <= soon).length;
}

function updateBellBadge() {
  if (!badge) return;
  const n = dueSoonCount();
  badge.textContent = String(n);
  badge.classList.toggle('hidden', n === 0);
}

function fmt(date) {
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function renderPanel() {
  if (!panel) return;
  const now = Date.now();
  const items = reminders();
  const header = el('div', { class: 'flex items-center justify-between border-b border-[var(--nf-line)] px-4 py-3' }, [
    el('span', { class: 'text-sm font-semibold', text: 'Reminders' }),
    el('span', { class: 'text-xs text-[var(--nf-ink-soft)]', text: items.length ? `${items.length} scheduled` : '' }),
  ]);

  const list = el('div', { class: 'flex max-h-80 flex-col gap-1 overflow-y-auto p-2' });
  if (!items.length) {
    list.append(el('p', { class: 'px-3 py-6 text-center text-sm text-[var(--nf-ink-soft)]', text: 'No reminders yet. Add one in a note.' }));
  } else {
    for (const { note, at } of items) {
      const due = at <= now;
      const link = el('a', {
        href: `note.html?id=${encodeURIComponent(note.id)}`,
        class: 'flex flex-col gap-0.5 rounded-lg px-3 py-2 transition-colors',
        style: 'color:var(--nf-ink)',
        onmouseenter: (e) => { e.currentTarget.style.background = 'var(--nf-hover)'; },
        onmouseleave: (e) => { e.currentTarget.style.background = ''; },
      }, [
        el('span', { class: 'truncate text-sm font-medium', text: note.title || 'Untitled note' }),
        el('span', {
          class: 'text-xs',
          style: due ? 'color:var(--nf-danger)' : 'color:var(--nf-ink-soft)',
          text: due ? `Due ${fmt(new Date(at))}` : fmt(new Date(at)),
        }),
      ]);
      list.append(link);
    }
  }

  const footer = el('div', { class: 'border-t border-[var(--nf-line)] p-2' });
  const permission = ('Notification' in window) ? Notification.permission : 'unsupported';
  if (permission === 'default') {
    const enable = el('button', { type: 'button', class: 'nf-btn nf-btn-ghost w-full', text: 'Enable browser notifications' });
    enable.addEventListener('click', async () => {
      const result = await requestNotificationPermission();
      toast(result === 'granted' ? 'Notifications enabled' : 'Notifications not enabled', result === 'granted' ? 'success' : 'error');
      renderPanel();
    });
    footer.append(enable);
  } else if (permission === 'granted') {
    footer.append(el('p', { class: 'px-2 py-1 text-center text-xs text-[var(--nf-ink-soft)]', text: 'Browser notifications are on.' }));
  }

  panel.replaceChildren(header, list, footer);
  icons();
}

function closePanel() {
  if (!panel) return;
  panel.classList.add('hidden');
  bellBtn?.setAttribute('aria-expanded', 'false');
}

/** Build the bell + dropdown in the navbar host. */
export function mountBell(host) {
  if (!host || document.getElementById('nf-bell-btn')) return;
  wrap = el('div', { class: 'relative' });
  bellBtn = el('button', {
    type: 'button', id: 'nf-bell-btn', class: 'nf-icon-btn relative',
    'aria-label': 'Reminders', 'aria-expanded': 'false',
  }, el('span', { html: '<i data-lucide="bell" class="h-5 w-5"></i>' }));
  badge = el('span', {
    class: 'absolute -right-0.5 -top-0.5 hidden min-w-[1rem] rounded-full px-1 text-center text-[.6rem] font-bold leading-4',
    style: 'background:var(--nf-danger);color:#fff',
  });
  bellBtn.append(badge);

  panel = el('div', { id: 'nf-bell-panel', class: 'nf-panel absolute right-0 top-11 z-50 hidden w-80 overflow-hidden shadow-2xl' });

  bellBtn.addEventListener('click', () => {
    const willOpen = panel.classList.contains('hidden');
    if (willOpen) { renderPanel(); panel.classList.remove('hidden'); }
    else panel.classList.add('hidden');
    bellBtn.setAttribute('aria-expanded', String(willOpen));
  });

  wrap.append(bellBtn, panel);
  host.append(wrap);
  document.addEventListener('click', (e) => { if (wrap && !wrap.contains(e.target)) closePanel(); });

  updateBellBadge();
  checkReminders();
  setInterval(checkReminders, CHECK_MS);
  window.addEventListener('nf:changed', () => { updateBellBadge(); if (panel && !panel.classList.contains('hidden')) renderPanel(); });
  icons();
}
