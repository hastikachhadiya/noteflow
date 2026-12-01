import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, CheckCircle2, FileText, Loader2 } from '../lib/icons';
import { api } from '../lib/api';
import { useCounts } from '../lib/data';
import { Spinner } from '../lib/ui';
import CountUp from '../components/reactbits/CountUp';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import { CATEGORIES, fmtDate, isOverdue, noteId, ymd } from '../lib/utils';

const STATS = [
  { key: 'active', label: 'Active notes', icon: FileText },
  { key: 'done', label: 'Completed', icon: CheckCircle2 },
  { key: 'doing', label: 'In progress', icon: Loader2 },
  { key: 'overdue', label: 'Overdue', icon: AlertTriangle, danger: true },
  { key: 'reminders', label: 'Reminders', icon: Bell },
];

export default function Dashboard() {
  const { counts } = useCounts();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.notes.list().then(setNotes).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => ({
    active: notes.length,
    done: notes.filter((n) => n.status === 'done').length,
    doing: notes.filter((n) => n.status === 'doing').length,
    overdue: notes.filter(isOverdue).length,
    reminders: notes.filter((n) => n.reminderAt).length,
  }), [notes]);

  const byCategory = useMemo(() => CATEGORIES.map((c) => ({
    name: c,
    count: notes.filter((n) => n.category === c).length,
  })), [notes]);

  const activity = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return { date: d, key: ymd(d), count: 0 };
    });
    notes.forEach((n) => {
      const key = ymd(new Date(n.updatedAt));
      const day = days.find((d) => d.key === key);
      if (day) day.count += 1;
    });
    return days;
  }, [notes]);

  const upcoming = useMemo(() => notes
    .filter((n) => n.dueDate || n.reminderAt)
    .sort((a, b) => new Date(a.dueDate || a.reminderAt) - new Date(b.dueDate || b.reminderAt))
    .slice(0, 5), [notes]);

  const total = notes.length || 1;
  const donePct = Math.round((stats.done / total) * 100);

  if (loading) return <div className="flex justify-center py-20"><Spinner size={26} /></div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="nf-grad-text text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-[var(--nf-ink-soft)]">A live overview of your productivity.</p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {STATS.map(({ key, label, icon: Icon, danger }) => (
          <SpotlightCard key={key} className="nf-card nf-stat p-4">
            <div className="flex items-center justify-between">
              <CountUp end={stats[key]} className="nf-grad-text text-3xl font-bold" />
              <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: danger && stats[key] ? 'rgba(225,29,72,.12)' : 'var(--nf-brand-soft)' }}>
                <Icon size={16} style={{ color: danger && stats[key] ? 'var(--nf-danger)' : 'var(--nf-brand)' }} />
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--nf-ink-soft)]">{label}</p>
          </SpotlightCard>
        ))}
        <SpotlightCard className="nf-card nf-stat p-4">
          <div className="flex items-center justify-between">
            <CountUp end={counts.archived} className="nf-grad-text text-3xl font-bold" />
            <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: 'var(--nf-brand-soft)' }}>
              <FileText size={16} style={{ color: 'var(--nf-brand)' }} />
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--nf-ink-soft)]">Archived</p>
        </SpotlightCard>
      </section>

      <div className="grid gap-3 lg:grid-cols-3">
        <section className="nf-card p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">Activity — last 7 days</h2>
          <ul className="mt-3 space-y-2">
            {activity.map((day) => {
              const max = Math.max(1, ...activity.map((d) => d.count));
              return (
                <li key={day.key} className="flex items-center gap-3 text-xs">
                  <span className="w-12 shrink-0 text-[var(--nf-ink-soft)]">{day.date.toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--nf-input)' }}>
                    <span className="block h-full rounded-full" style={{ width: `${(day.count / max) * 100}%`, background: 'var(--nf-brand)' }} />
                  </span>
                  <span className="w-4 text-right tabular-nums">{day.count}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="nf-card flex flex-col items-center justify-center p-5">
          <h2 className="self-start text-sm font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">Completion</h2>
          <div
            className="my-4 grid h-36 w-36 place-items-center rounded-full"
            style={{ background: `conic-gradient(var(--nf-brand) ${donePct * 3.6}deg, var(--nf-input) 0deg)` }}
            role="img"
            aria-label={`${donePct}% complete`}
          >
            <div className="grid h-28 w-28 place-items-center rounded-full" style={{ background: 'var(--nf-card-solid)' }}>
              <span className="text-2xl font-bold">{donePct}%</span>
            </div>
          </div>
          <ul className="w-full space-y-1 text-xs text-[var(--nf-ink-soft)]">
            <li>To do: {notes.filter((n) => (n.status || 'todo') === 'todo').length}</li>
            <li>In progress: {stats.doing}</li>
            <li>Done: {stats.done}</li>
          </ul>
        </section>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="nf-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">Notes by category</h2>
          <ul className="mt-3 space-y-2">
            {byCategory.map((row) => (
              <li key={row.name} className="flex items-center gap-3 text-xs">
                <span className="w-20 shrink-0">{row.name}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--nf-input)' }}>
                  <span className="block h-full rounded-full" style={{ width: `${(row.count / total) * 100}%`, background: 'var(--nf-brand)' }} />
                </span>
                <span className="w-4 text-right tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="nf-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">Upcoming</h2>
          <ul className="mt-3 space-y-2">
            {upcoming.length === 0 && <li className="text-sm text-[var(--nf-ink-soft)]">Nothing due or scheduled.</li>}
            {upcoming.map((note) => (
              <li key={noteId(note)} className="flex items-center gap-2 text-sm">
                <Link to={`/notes/${noteId(note)}`} className="min-w-0 flex-1 truncate hover:underline">{note.title}</Link>
                <span className="nf-chip" style={isOverdue(note) ? { color: 'var(--nf-danger)' } : undefined}>
                  {note.dueDate ? fmtDate(note.dueDate, { day: '2-digit', month: 'short' }) : 'Reminder'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
