import { Link } from 'react-router-dom';
import { Archive, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { fmtDate, isOverdue, noteId, NOTE_COLOUR_STYLE, timeAgo } from '../lib/utils';

const plain = (text = '') => text
  .replace(/```[\s\S]*?```/g, ' ')
  .replace(/[#*_>`~\-[\]()!]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export default function NoteCard({ note, onPin, onArchive, onTrash, showStatus = true }) {
  const id = noteId(note);
  const overdue = isOverdue(note);
  const excerpt = plain(note.content).slice(0, 150);

  return (
    <article className="nf-card nf-card-hover group relative flex flex-col gap-3 p-4" style={NOTE_COLOUR_STYLE(note)}>
      <Link to={`/notes/${id}`} className="absolute inset-0 z-0 rounded-2xl" aria-label={`Open ${note.title}`} />

      <div className="pointer-events-none relative z-10 flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 text-[.98rem] font-semibold leading-snug transition-colors group-hover:text-[var(--nf-brand)]">
          {note.title}
          {note.pinned && <Pin size={13} className="ml-1 inline align-middle" style={{ color: 'var(--nf-brand)' }} aria-label="Pinned" />}
        </h3>
        <span className="nf-chip shrink-0">{note.category}</span>
      </div>

      {excerpt && <p className="pointer-events-none relative z-10 line-clamp-3 text-sm text-[var(--nf-ink-soft)]">{excerpt}</p>}

      <div className="pointer-events-none relative z-10 mt-auto flex flex-wrap items-center gap-1.5">
        {showStatus && note.status !== 'todo' && (
          <span className="nf-chip" style={note.status === 'done' ? { color: 'var(--nf-brand)' } : undefined}>
            {note.status === 'done' ? 'Done' : 'In progress'}
          </span>
        )}
        {(note.tags || []).slice(0, 3).map((tag) => <span key={tag} className="nf-chip">#{tag}</span>)}
        {note.dueDate && (
          <span className="nf-chip" style={overdue ? { color: 'var(--nf-danger)' } : undefined} title="Due date">
            {fmtDate(note.dueDate, { day: '2-digit', month: 'short' })}
          </span>
        )}
        <span className="ml-auto text-xs text-[var(--nf-ink-soft)]">{timeAgo(note.updatedAt)}</span>
      </div>

      <div className="relative z-10 flex items-center justify-end gap-0.5 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <button type="button" className="nf-icon-btn" aria-label={note.pinned ? 'Unpin note' : 'Pin note'} onClick={() => onPin?.(note)}>
          {note.pinned ? <PinOff size={16} /> : <Pin size={16} />}
        </button>
        {onArchive && (
          <button type="button" className="nf-icon-btn" aria-label={note.archived ? 'Unarchive' : 'Archive'} onClick={() => onArchive(note)}>
            <Archive size={16} />
          </button>
        )}
        <Link to={`/notes/${id}/edit`} className="nf-icon-btn" aria-label="Edit note"><Pencil size={16} /></Link>
        {onTrash && (
          <button type="button" className="nf-icon-btn nf-danger-hover" aria-label="Move to trash" onClick={() => onTrash(note)}>
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </article>
  );
}


