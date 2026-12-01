import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from '../lib/icons';
import { api } from '../lib/api';
import { useCounts } from '../lib/data';
import { useConfirm, useToast } from '../lib/ui';

const download = (name, data) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

export default function Profile() {
  const toast = useToast();
  const confirm = useConfirm();
  const { counts, refresh } = useCounts();
  const [notes, setNotes] = useState([]);
  const fileRef = useRef(null);

  useEffect(() => {
    api.notes.exportAll().then(setNotes).catch(() => {});
  }, []);

  const exportNotes = async () => {
    try {
      const all = await api.notes.exportAll();
      download(`noteflow-notes-${new Date().toISOString().slice(0, 10)}.json`, all);
      toast('Notes exported');
    } catch (err) { toast(err.message, 'error'); }
  };

  const backup = async () => {
    try {
      const [allNotes, planner, settings] = await Promise.all([
        api.notes.exportAll(),
        api.planner.list('2020-01-01', '2099-12-31'),
        api.settings.get(),
      ]);
      download(`noteflow-backup-${new Date().toISOString().slice(0, 10)}.json`, { version: 2, exportedAt: new Date().toISOString(), notes: allNotes, planner, settings });
      toast('Backup downloaded');
    } catch (err) { toast(err.message, 'error'); }
  };

  const importFile = async (file) => {
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      const incoming = Array.isArray(payload) ? payload : payload.notes;
      if (!Array.isArray(incoming)) throw new Error('No notes found in this file.');
      const replace = await confirm({
        title: 'Import notes',
        message: `Found ${incoming.length} note(s). Replace all current notes, or keep them and add the imported ones?`,
        confirmText: 'Replace all',
        cancelText: 'Merge',
      });
      const result = await api.notes.importAll(incoming, replace ? 'replace' : 'merge');
      toast(`Imported ${result.imported} note(s)`);
      refresh();
      setNotes(await api.notes.exportAll());
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const stats = [
    { label: 'Active notes', value: counts.total },
    { label: 'Pinned', value: counts.pinned },
    { label: 'Archived', value: counts.archived },
    { label: 'In trash', value: counts.trashed },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="nf-grad-text text-2xl font-bold">Profile</h1>
        <p className="text-sm text-[var(--nf-ink-soft)]">A quick look at your notes and your data tools.</p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="nf-card p-4">
            <div className="text-2xl font-bold">{stat.value}</div>
            <p className="mt-1 text-xs text-[var(--nf-ink-soft)]">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">Your data</h2>
        <p className="mt-1 text-sm text-[var(--nf-ink-soft)]">Export all notes to JSON, or import a previous backup.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="nf-btn nf-btn-ghost" onClick={exportNotes}><Download size={16} /> Export JSON</button>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> Import JSON</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
          <span className="text-xs text-[var(--nf-ink-soft)]">{notes.length} note(s) in the database</span>
        </div>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">Backup &amp; restore</h2>
        <p className="mt-1 text-sm text-[var(--nf-ink-soft)]">Everything — notes, versions, planner and settings — in one file.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="nf-btn nf-btn-ghost" onClick={backup}><Download size={16} /> Download full backup</button>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> Restore backup</button>
        </div>
      </section>
    </div>
  );
}
