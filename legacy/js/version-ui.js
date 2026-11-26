/**
 * version-ui.js — modal for browsing/restoring a note's version history.
 */
import { listVersions, deleteVersion, clearVersions } from './versions.js';
import { el, icons, toast, confirmDialog } from './ui.js';

export function openVersionHistory(noteId, { onRestore } = {}) {
  const host = document.getElementById('nf-modal-root') ?? document.body;
  let versions = listVersions(noteId);

  const list = el('div', { class: 'flex max-h-[60vh] flex-col gap-2 overflow-y-auto' });
  const panel = el('div', {
    role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Version history',
    class: 'nf-panel w-full max-w-2xl p-5 shadow-2xl',
  });

  const close = () => {
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  function renderList() {
    list.replaceChildren();
    if (!versions.length) {
      list.append(el('p', { class: 'py-8 text-center text-sm text-[var(--nf-ink-soft)]', text: 'No saved versions yet. Versions are captured when a note is edited.' }));
      return;
    }
    for (const v of versions) {
      const preview = String(v.content || '').replace(/[#>*_`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);
      const restore = el('button', { type: 'button', class: 'nf-btn nf-btn-primary text-xs', text: 'Restore' });
      restore.addEventListener('click', () => {
        if (!onRestore) { toast('Open the note editor to restore a version', 'info'); return; }
        onRestore(v);
        close();
      });
      const del = el('button', { type: 'button', class: 'nf-icon-btn nf-danger-hover', 'aria-label': 'Delete version', title: 'Delete version' },
        el('span', { html: '<i data-lucide="trash-2" class="h-3.5 w-3.5"></i>' }));
      del.addEventListener('click', () => {
        deleteVersion(noteId, v.id);
        versions = versions.filter((x) => x.id !== v.id);
        renderList();
        footer.classList.toggle('hidden', versions.length === 0);
        icons();
      });

      list.append(el('div', { class: 'flex flex-col gap-1 rounded-lg border border-[var(--nf-line)] p-3' }, [
        el('div', { class: 'flex flex-wrap items-center justify-between gap-2' }, [
          el('span', { class: 'text-xs font-semibold', text: new Date(v.at).toLocaleString() }),
          el('div', { class: 'flex items-center gap-1' }, [restore, del]),
        ]),
        el('p', { class: 'text-sm font-medium', text: v.title || 'Untitled note' }),
        el('p', { class: 'line-clamp-2 text-xs text-[var(--nf-ink-soft)]', text: preview || '—' }),
      ]));
    }
  }

  const clearBtn = el('button', { type: 'button', class: 'nf-btn nf-btn-danger text-xs', text: 'Clear history' });
  clearBtn.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Clear version history?',
      message: 'All saved versions of this note will be removed. The note itself is not affected.',
      confirmText: 'Clear history',
      danger: true,
    });
    if (!ok) return;
    clearVersions(noteId);
    versions = [];
    renderList();
    footer.classList.add('hidden');
  });

  const closeBtn = el('button', { type: 'button', class: 'nf-icon-btn', 'aria-label': 'Close' },
    el('span', { html: '<i data-lucide="x" class="h-5 w-5"></i>' }));
  closeBtn.addEventListener('click', close);

  panel.append(
    el('div', { class: 'mb-3 flex items-center justify-between gap-2' }, [
      el('div', { class: 'flex items-center gap-2' }, [
        el('span', { html: '<i data-lucide="history" class="h-5 w-5" style="color:var(--nf-brand)"></i>' }),
        el('h2', { class: 'text-base font-semibold', text: 'Version history' }),
      ]),
      closeBtn,
    ]),
    el('p', { class: 'mb-3 text-xs text-[var(--nf-ink-soft)]', text: 'The 25 most recent snapshots for this note. Restoring creates a new version, so it is reversible.' }),
    list,
  );

  const footer = el('div', { class: 'mt-3 flex justify-end' });
  if (versions.length) footer.append(clearBtn);
  panel.append(footer);

  const backdrop = el('div', {
    class: 'fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm',
  }, panel);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', onKey);

  host.append(backdrop);
  renderList();
  if (!versions.length) footer.classList.add('hidden');
  icons();
  panel.querySelector('button')?.focus();
}
