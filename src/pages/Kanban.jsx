import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useCounts } from '../lib/data';
import { useToast, Spinner } from '../lib/ui';
import { NOTE_COLOUR_STYLE, STATUSES, cn, noteId } from '../lib/utils';

export default function Kanban() {
  const toast = useToast();
  const { refresh } = useCounts();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);

  const load = useCallback(async () => {
    try { setNotes(await api.notes.list()); }
    catch (err) { toast(err.message, 'error'); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const move = async (id, status) => {
    const note = notes.find((n) => noteId(n) === id);
    if (!note || note.status === status) return;
    setNotes((list) => list.map((n) => (noteId(n) === id ? { ...n, status } : n)));
    try {
      await api.notes.update(id, { status });
      refresh();
    } catch (err) {
      toast(err.message, 'error');
      load();
    }
  };

  const drop = (event, status) => {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/plain') || dragging;
    setOver(null);
    setDragging(null);
    if (id) move(id, status);
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner size={26} /></div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="nf-grad-text text-2xl font-bold">Kanban board</h1>
        <p className="text-sm text-[var(--nf-ink-soft)]">Drag notes between columns or change the status.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {STATUSES.map((status) => {
          const items = notes.filter((n) => (n.status || 'todo') === status.id);
          return (
            <section
              key={status.id}
              className={cn('nf-card nf-kanban-col flex flex-col gap-2 p-3', over === status.id && 'nf-drop')}
              onDragOver={(e) => { e.preventDefault(); setOver(status.id); }}
              onDragLeave={() => setOver((v) => (v === status.id ? null : v))}
              onDrop={(e) => drop(e, status.id)}
              aria-label={status.label}
            >
              <header className="flex items-center justify-between px-1">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <span className="h-2 w-2 rounded-full" style={{ background: status.id === 'done' ? 'var(--nf-brand)' : status.id === 'doing' ? '#f59e0b' : '#64748b' }} />
                  {status.label}
                </h2>
                <span className="nf-chip">{items.length}</span>
              </header>

              {items.map((note) => (
                <article
                  key={noteId(note)}
                  draggable
                  onDragStart={(e) => { setDragging(noteId(note)); e.dataTransfer.setData('text/plain', noteId(note)); e.dataTransfer.effectAllowed = 'move'; }}
                  onDragEnd={() => { setDragging(null); setOver(null); }}
                  className={cn('nf-panel cursor-grab p-3 active:cursor-grabbing', dragging === noteId(note) && 'nf-drag')}
                  style={NOTE_COLOUR_STYLE(note)}
                >
                  <Link to={`/notes/${noteId(note)}`} className="text-sm font-semibold hover:underline">{note.title}</Link>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--nf-ink-soft)]">{note.content.replace(/[#*_>`]/g, '').slice(0, 100)}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    {(note.tags || []).slice(0, 2).map((t) => <span key={t} className="nf-chip">#{t}</span>)}
                    <select
                      className="nf-input ml-auto w-auto py-1 text-xs"
                      value={note.status || 'todo'}
                      onChange={(e) => move(noteId(note), e.target.value)}
                      aria-label={`Change status of ${note.title}`}
                    >
                      {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </div>
                </article>
              ))}

              {items.length === 0 && <p className="px-1 py-6 text-center text-xs text-[var(--nf-ink-soft)]">Drop notes here</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
