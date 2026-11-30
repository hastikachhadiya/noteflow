import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, StickyNote } from 'lucide-react';
import NoteCard from '../components/NoteCard';
import { api } from '../lib/api';
import { useCounts } from '../lib/data';
import { useConfirm, useToast, Spinner, EmptyState } from '../lib/ui';
import { CATEGORIES, COLOURS, noteId } from '../lib/utils';

const SORTS = [
  { id: 'updated-desc', label: 'Last updated (newest)' },
  { id: 'updated-asc', label: 'Last updated (oldest)' },
  { id: 'created-desc', label: 'Date created (newest)' },
  { id: 'title-asc', label: 'Title A–Z' },
  { id: 'title-desc', label: 'Title Z–A' },
];

export default function Notes() {
  const toast = useToast();
  const confirm = useConfirm();
  const { refresh } = useCounts();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [colour, setColour] = useState('all');
  const [tag, setTag] = useState('all');
  const [pin, setPin] = useState('all');
  const [sort, setSort] = useState('updated-desc');

  const load = useCallback(async () => {
    try {
      setNotes(await api.notes.list());
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const tags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags || []))].sort(), [notes]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = notes.filter((note) => {
      if (category !== 'all' && note.category !== category) return false;
      if (colour !== 'all' && note.colour !== colour) return false;
      if (tag !== 'all' && !(note.tags || []).includes(tag)) return false;
      if (pin === 'pinned' && !note.pinned) return false;
      if (pin === 'unpinned' && note.pinned) return false;
      if (needle) {
        const hay = [note.title, note.content, ...(note.tags || [])].join('\n').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

    const cmp = {
      'updated-desc': (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
      'updated-asc': (a, b) => new Date(a.updatedAt) - new Date(b.updatedAt),
      'created-desc': (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      'title-asc': (a, b) => a.title.localeCompare(b.title),
      'title-desc': (a, b) => b.title.localeCompare(a.title),
    }[sort];

    return [...list].sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || cmp(a, b));
  }, [notes, q, category, colour, tag, pin, sort]);

  const after = async () => { await load(); refresh(); };

  const togglePin = async (note) => {
    try {
      await api.notes.update(noteId(note), { pinned: !note.pinned });
      toast(note.pinned ? 'Note unpinned' : 'Note pinned');
      after();
    } catch (err) { toast(err.message, 'error'); }
  };

  const archive = async (note) => {
    try {
      await api.notes.update(noteId(note), { archived: true, pinned: false });
      toast('Note archived');
      after();
    } catch (err) { toast(err.message, 'error'); }
  };

  const trash = async (note) => {
    const ok = await confirm({ title: 'Move to trash?', message: 'The note will be moved to Trash. You can restore it later.', confirmText: 'Move to trash', danger: true });
    if (!ok) return;
    try {
      await api.notes.trash(noteId(note));
      toast('Moved to trash');
      after();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="nf-grad-text text-2xl font-bold">Notes</h1>
          <p className="text-sm text-[var(--nf-ink-soft)]">Everything you have captured, in one place.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="nf-chip">{notes.length} active</span>
            <span className="nf-chip">{notes.filter((n) => n.pinned).length} pinned</span>
            <span className="nf-chip">{tags.length} tags</span>
          </div>
        </div>
        <Link to="/new" className="nf-btn nf-btn-primary"><Plus size={16} /> New note</Link>
      </div>

      <section className="nf-card space-y-3 p-4" aria-label="Search and filters">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--nf-ink-soft)]" />
          <input className="nf-input pl-9" type="search" placeholder="Search notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <select className="nf-input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="nf-input" value={colour} onChange={(e) => setColour(e.target.value)} aria-label="Filter by colour">
            <option value="all">All colours</option>
            {Object.keys(COLOURS).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="nf-input" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by tag">
            <option value="all">All tags</option>
            {tags.map((t) => <option key={t} value={t}>#{t}</option>)}
          </select>
          <select className="nf-input" value={pin} onChange={(e) => setPin(e.target.value)} aria-label="Filter by pinned">
            <option value="all">Pinned &amp; not</option>
            <option value="pinned">Pinned only</option>
            <option value="unpinned">Not pinned</option>
          </select>
          <select className="nf-input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort notes">
            {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={() => { setQ(''); setCategory('all'); setColour('all'); setTag('all'); setPin('all'); }}>
            Clear filters
          </button>
        </div>
      </section>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="nf-card h-40 p-4"><div className="nf-skel h-full" /></div>)}
        </div>
      ) : visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((note) => (
            <NoteCard key={noteId(note)} note={note} onPin={togglePin} onArchive={archive} onTrash={trash} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={StickyNote}
          title="No notes found"
          message={notes.length ? 'Try clearing the filters or searching for something else.' : 'Create your first note to get started.'}
          action={<Link to="/new" className="nf-btn nf-btn-primary mt-2"><Plus size={16} /> New note</Link>}
        />
      )}

      <div className="flex items-center justify-center text-xs text-[var(--nf-ink-soft)]">
        {loading ? <Spinner /> : `${visible.length} of ${notes.length} notes`}
      </div>
    </div>
  );
}
