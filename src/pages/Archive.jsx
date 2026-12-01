import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive as ArchiveIcon, RotateCcw, Trash2 } from '../lib/icons';
import { api } from '../lib/api';
import { useCounts } from '../lib/data';
import { useConfirm, useToast, EmptyState, Spinner } from '../lib/ui';
import { fmtDate, noteId, NOTE_COLOUR_STYLE } from '../lib/utils';

export default function Archive() {
  const toast = useToast();
  const confirm = useConfirm();
  const { refresh } = useCounts();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setNotes(await api.notes.list({ view: 'archived' })); }
    catch (err) { toast(err.message, 'error'); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const unarchive = async (note) => {
    try {
      await api.notes.update(noteId(note), { archived: false });
      toast('Note restored to Notes');
      await load();
      refresh();
    } catch (err) { toast(err.message, 'error'); }
  };

  const purge = async (note) => {
    const ok = await confirm({ title: 'Delete forever?', message: `“${note.title}” will be permanently deleted.`, confirmText: 'Delete forever', danger: true });
    if (!ok) return;
    try {
      await api.notes.purge(noteId(note));
      toast('Note deleted');
      await load();
      refresh();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Archive</h1>
        <p className="text-sm text-[var(--nf-ink-soft)]">Notes you archived — out of the way, never lost.</p>
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size={24} /></div> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {notes.map((note) => (
            <article key={noteId(note)} className="nf-card flex flex-col gap-2 p-4" style={NOTE_COLOUR_STYLE(note)}>
              <Link to={`/notes/${noteId(note)}`} className="font-semibold hover:underline">{note.title}</Link>
              <p className="line-clamp-2 text-sm text-[var(--nf-ink-soft)]">{note.content.replace(/[#*_>`]/g, '').slice(0, 140)}</p>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--nf-ink-soft)]">
                <span className="nf-chip">{note.category}</span>
                <span>{fmtDate(note.updatedAt)}</span>
                <span className="ml-auto flex gap-0.5">
                  <button type="button" className="nf-icon-btn" aria-label="Restore" onClick={() => unarchive(note)}><RotateCcw size={16} /></button>
                  <button type="button" className="nf-icon-btn nf-danger-hover" aria-label="Delete forever" onClick={() => purge(note)}><Trash2 size={16} /></button>
                </span>
              </div>
            </article>
          ))}
          {notes.length === 0 && <EmptyState icon={ArchiveIcon} title="Nothing archived" message="Archive notes to keep your list tidy." action={<Link to="/" className="nf-btn nf-btn-ghost mt-2">Back to notes</Link>} />}
        </div>
      )}
    </div>
  );
}
