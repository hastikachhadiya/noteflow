import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, Download, History, Pencil, Pin, PinOff, Trash2 } from '../lib/icons';
import Markdown from '../components/Markdown';
import { api } from '../lib/api';
import { useCounts } from '../lib/data';
import { useConfirm, useToast, Spinner, Modal } from '../lib/ui';
import { COLOURS, fmtDate, fmtDateTime, isOverdue, timeAgo } from '../lib/utils';

export default function NoteView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { refresh } = useCounts();
  const [note, setNote] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [versions, setVersions] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.notes.get(id);
      setNote(data);
      fetch(`/api/notes/${id}/attachments`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : []))
        .then(setAttachments)
        .catch(() => {});
    } catch (err) {
      toast(err.message, 'error');
      navigate('/');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => { load(); }, [load]);

  const patch = async (body, message) => {
    try {
      const next = await api.notes.update(id, body);
      setNote(next);
      refresh();
      if (message) toast(message);
    } catch (err) { toast(err.message, 'error'); }
  };

  const archive = async () => {
    await patch({ archived: true, pinned: false }, 'Note archived');
    navigate('/');
  };

  const trash = async () => {
    const ok = await confirm({ title: 'Move to trash?', message: 'The note will be moved to Trash. You can restore it later.', confirmText: 'Move to trash', danger: true });
    if (!ok) return;
    try {
      await api.notes.trash(id);
      refresh();
      toast('Moved to trash');
      navigate('/');
    } catch (err) { toast(err.message, 'error'); }
  };

  const openVersions = async () => {
    try { setVersions(await api.versions.list(id)); } catch (err) { toast(err.message, 'error'); }
  };

  const restore = async (version) => {
    const ok = await confirm({ title: 'Restore this version?', message: `"${version.title}" from ${fmtDateTime(version.snapshottedAt)} will replace the current note.`, confirmText: 'Restore' });
    if (!ok) return;
    try {
      await api.versions.restore(id, version._id);
      setVersions(null);
      await load();
      toast('Version restored');
    } catch (err) { toast(err.message, 'error'); }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner size={26} /></div>;
  if (!note) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link to="/" className="nf-icon-btn" aria-label="Back"><ArrowLeft size={18} /></Link>
          <h1 className="text-2xl font-bold">Note</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="nf-btn nf-btn-ghost" onClick={openVersions}><History size={16} /> History</button>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={() => patch({ pinned: !note.pinned }, note.pinned ? 'Note unpinned' : 'Note pinned')}>
            {note.pinned ? <PinOff size={16} /> : <Pin size={16} />} {note.pinned ? 'Unpin' : 'Pin'}
          </button>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={archive}><Archive size={16} /> Archive</button>
          <Link to={`/notes/${id}/edit`} className="nf-btn nf-btn-ghost"><Pencil size={16} /> Edit</Link>
          <button type="button" className="nf-btn nf-btn-danger" onClick={trash}><Trash2 size={16} /> Delete</button>
        </div>
      </div>

      <article className="nf-card p-6" style={{ borderLeft: `5px solid ${COLOURS[note.colour] || COLOURS.emerald}` }}>
        <h2 className="text-2xl font-bold leading-tight">{note.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--nf-ink-soft)]">
          <span className="nf-chip">{note.category}</span>
          <span className="nf-chip">{note.status === 'done' ? 'Done' : note.status === 'doing' ? 'In progress' : 'To do'}</span>
          {(note.tags || []).map((tag) => <span key={tag} className="nf-chip">#{tag}</span>)}
          {note.dueDate && <span className="nf-chip" style={isOverdue(note) ? { color: 'var(--nf-danger)' } : undefined}>Due {fmtDate(note.dueDate)}</span>}
          {note.reminderAt && <span className="nf-chip">Reminder {fmtDateTime(note.reminderAt)}</span>}
          <span>Updated {timeAgo(note.updatedAt)}</span>
        </div>

        <div className="mt-5"><Markdown>{note.content}</Markdown></div>

        {attachments.length > 0 && (
          <div className="mt-6 border-t border-[var(--nf-line)] pt-4">
            <h3 className="mb-2 text-sm font-semibold">Attachments</h3>
            <ul className="space-y-2">
              {attachments.map((a) => (
                <li key={a._id} className="flex items-center gap-2 rounded-lg border border-[var(--nf-line)] px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  <span className="text-xs text-[var(--nf-ink-soft)]">{Math.max(1, Math.round(a.size / 1024))} KB</span>
                  <a className="nf-icon-btn" href={api.attachments.downloadUrl(a._id)} aria-label={`Download ${a.name}`}><Download size={16} /></a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>

      <Modal open={versions !== null} onClose={() => setVersions(null)} title="Version history">
        {versions?.length === 0 && <p className="text-sm text-[var(--nf-ink-soft)]">No saved versions yet.</p>}
        <ul className="space-y-2">
          {versions?.map((v) => (
            <li key={v._id} className="rounded-lg border border-[var(--nf-line)] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{v.title}</p>
                  <p className="text-xs text-[var(--nf-ink-soft)]">{fmtDateTime(v.snapshottedAt)}</p>
                </div>
                <button type="button" className="nf-btn nf-btn-ghost" onClick={() => restore(v)}>Restore</button>
              </div>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
