import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, History, Paperclip, Save, Trash2, Upload } from '../lib/icons';
import Markdown from '../components/Markdown';
import { api, fileToBase64 } from '../lib/api';
import { useToast, useConfirm, Spinner, Modal } from '../lib/ui';
import { CATEGORIES, COLOURS, STATUSES, cn, fmtDateTime, noteId, ymd } from '../lib/utils';

const toDateInput = (value) => (value ? ymd(new Date(value)) : '');
const toDateTimeInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function Editor() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef(null);

  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState([]);
  const [form, setForm] = useState({
    title: '', content: '', category: 'Personal', colour: 'emerald', status: 'todo', dueDate: '', reminderAt: '', tags: '',
  });

  const load = useCallback(async () => {
    if (!editing) return;
    try {
      const note = await api.notes.get(id);
      setForm({
        title: note.title,
        content: note.content,
        category: note.category || 'Personal',
        colour: note.colour || 'emerald',
        status: note.status || 'todo',
        dueDate: toDateInput(note.dueDate),
        reminderAt: toDateTimeInput(note.reminderAt),
        tags: (note.tags || []).join(', '),
      });
    } catch (err) {
      toast(err.message, 'error');
      navigate('/');
    } finally {
      setLoading(false);
    }
  }, [editing, id, navigate, toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!editing) return;
    fetch(`/api/notes/${id}/attachments`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then(setAttachments)
      .catch(() => {});
  }, [editing, id]);

  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setError(''); };

  const parseTags = () => [...new Set(form.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))];

  const validate = () => {
    const title = form.title.trim();
    if (title.length < 3 || title.length > 100) return 'Title must be 3–100 characters.';
    if (!form.content.trim()) return 'Content is required.';
    const tags = parseTags();
    if (tags.length > 5) return 'Use at most 5 tags.';
    if (tags.some((t) => t.length < 2 || t.length > 20)) return 'Each tag must be 2–20 characters.';
    return '';
  };

  const save = async (e) => {
    e.preventDefault();
    const message = validate();
    if (message) return setError(message);
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        content: form.content,
        category: form.category,
        colour: form.colour,
        status: form.status,
        tags: parseTags(),
        dueDate: form.dueDate || null,
        reminderAt: form.reminderAt ? new Date(form.reminderAt).toISOString() : null,
      };
      const note = editing ? await api.notes.update(id, payload) : await api.notes.create(payload);
      toast(editing ? 'Note saved' : 'Note created');
      navigate(`/notes/${noteId(note)}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const upload = async (file) => {
    if (!file) return;
    if (file.size > 1_000_000) return toast('File is too large (max 1 MB)', 'error');
    try {
      const data = await fileToBase64(file);
      const meta = await api.attachments.upload(id, { name: file.name, type: file.type, size: file.size, data });
      setAttachments((list) => [...list, meta]);
      toast('Attachment uploaded');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const removeAttachment = async (attachment) => {
    const ok = await confirm({ title: 'Remove attachment?', message: attachment.name, confirmText: 'Remove', danger: true });
    if (!ok) return;
    try {
      await api.attachments.remove(attachment._id);
      setAttachments((list) => list.filter((a) => a._id !== attachment._id));
      toast('Attachment removed');
    } catch (err) { toast(err.message, 'error'); }
  };

  const openVersions = async () => {
    try {
      setVersions(await api.versions.list(id));
      setVersionsOpen(true);
    } catch (err) { toast(err.message, 'error'); }
  };

  const restore = async (version) => {
    const ok = await confirm({ title: 'Restore this version?', message: `"${version.title}" from ${fmtDateTime(version.snapshottedAt)} will replace the current content.`, confirmText: 'Restore' });
    if (!ok) return;
    try {
      const note = await api.versions.restore(id, version._id);
      setForm((f) => ({ ...f, title: note.title, content: note.content, category: note.category, colour: note.colour, status: note.status, dueDate: toDateInput(note.dueDate), tags: (note.tags || []).join(', ') }));
      setVersionsOpen(false);
      toast('Version restored — save to keep it');
    } catch (err) { toast(err.message, 'error'); }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner size={26} /></div>;

  return (
    <div className="space-y-4">
      <div className="nf-glass sticky top-14 z-30 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--nf-line)] px-2 py-2">
        <div className="flex items-center gap-2">
          <Link to={editing ? `/notes/${id}` : '/'} className="nf-icon-btn" aria-label="Back"><ArrowLeft size={18} /></Link>
          <h1 className="nf-grad-text text-2xl font-bold">{editing ? 'Edit note' : 'New note'}</h1>
        </div>
        <div className="flex items-center gap-2">
          {editing && <button type="button" className="nf-btn nf-btn-ghost" onClick={openVersions}><History size={16} /> History</button>}
          <Link to={editing ? `/notes/${id}` : '/'} className="nf-btn nf-btn-ghost">Cancel</Link>
          <button type="submit" form="note-form" className="nf-btn nf-btn-primary" disabled={saving}>
            {saving ? <Spinner size={16} /> : <Save size={16} />} Save
          </button>
        </div>
      </div>

      <form id="note-form" onSubmit={save} className="nf-card space-y-4 p-5" noValidate>
        <label className="block text-sm font-medium">
          Title
          <input className="nf-input mt-1 text-lg font-semibold" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Note title…" maxLength={100} />
        </label>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm font-medium">
            Category
            <select className="nf-input mt-1" value={form.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Colour
            <select className="nf-input mt-1" value={form.colour} onChange={(e) => set('colour', e.target.value)}>
              {Object.keys(COLOURS).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Status
            <select className="nf-input mt-1" value={form.status} onChange={(e) => set('status', e.target.value)}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Due date
            <input type="date" className="nf-input mt-1" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Reminder
            <input type="datetime-local" className="nf-input mt-1" value={form.reminderAt} onChange={(e) => set('reminderAt', e.target.value)} />
          </label>
          <label className="block text-sm font-medium">
            Tags <span className="font-normal text-[var(--nf-ink-soft)]">(comma separated, max 5)</span>
            <input className="nf-input mt-1" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="work, sprint, ideas" />
          </label>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm font-medium">Content (Markdown)</span>
            <div className="flex gap-1 rounded-lg border border-[var(--nf-line)] p-0.5">
              <button type="button" className={cn('rounded-md px-2 py-1 text-xs', !preview && 'font-semibold')} style={!preview ? { background: 'var(--nf-hover)' } : undefined} onClick={() => setPreview(false)}>Write</button>
              <button type="button" className={cn('rounded-md px-2 py-1 text-xs', preview && 'font-semibold')} style={preview ? { background: 'var(--nf-hover)' } : undefined} onClick={() => setPreview(true)}>Preview</button>
            </div>
          </div>
          {preview ? (
            <div className="nf-input min-h-56"><Markdown>{form.content}</Markdown></div>
          ) : (
            <textarea className="nf-input min-h-56 font-mono text-[.85rem]" value={form.content} onChange={(e) => set('content', e.target.value)} placeholder="Write your note in Markdown…" />
          )}
          <div className="mt-1 text-right text-xs text-[var(--nf-ink-soft)]">{form.content.length} characters</div>
        </div>

        {error && <p className="nf-err" role="alert">{error}</p>}
      </form>

      {editing && (
        <section className="nf-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold"><Paperclip size={16} /> Attachments</h2>
            <div>
              <input ref={fileRef} type="file" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
              <button type="button" className="nf-btn nf-btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload</button>
            </div>
          </div>
          <p className="mt-1 text-xs text-[var(--nf-ink-soft)]">Files up to 1 MB are stored with the note.</p>
          <ul className="mt-3 space-y-2">
            {attachments.length === 0 && <li className="text-sm text-[var(--nf-ink-soft)]">No attachments yet.</li>}
            {attachments.map((a) => (
              <li key={a._id} className="flex items-center gap-2 rounded-lg border border-[var(--nf-line)] px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{a.name}</span>
                <span className="text-xs text-[var(--nf-ink-soft)]">{Math.max(1, Math.round(a.size / 1024))} KB</span>
                <a className="nf-icon-btn" href={api.attachments.downloadUrl(a._id)} aria-label={`Download ${a.name}`}><Download size={16} /></a>
                <button type="button" className="nf-icon-btn nf-danger-hover" aria-label={`Remove ${a.name}`} onClick={() => removeAttachment(a)}><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Modal open={versionsOpen} onClose={() => setVersionsOpen(false)} title="Version history">
        {versions.length === 0 && <p className="text-sm text-[var(--nf-ink-soft)]">No saved versions yet.</p>}
        <ul className="space-y-2">
          {versions.map((v) => (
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
