import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from '../lib/icons';
import { api } from '../lib/api';
import { useToast, Spinner } from '../lib/ui';
import { cn, fmtDate, todayYmd, ymd } from '../lib/utils';

export default function Planner() {
  const toast = useToast();
  const [date, setDate] = useState(todayYmd);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: '', start: '', end: '' });
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setTasks(await api.planner.list(date, date)); }
    catch (err) { toast(err.message, 'error'); }
    finally { setLoading(false); }
  }, [date, toast]);

  useEffect(() => { load(); }, [load]);

  const shift = (days) => {
    const d = new Date(`${date}T00:00:00`);
    d.setDate(d.getDate() + days);
    setDate(ymd(d));
  };

  const add = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setAdding(true);
    try {
      const task = await api.planner.create({ date, title: form.title.trim(), start: form.start, end: form.end });
      setTasks((list) => [...list, task].sort((a, b) => (a.start || '').localeCompare(b.start || '')));
      setForm({ title: '', start: '', end: '' });
      toast('Task added');
    } catch (err) { toast(err.message, 'error'); } finally { setAdding(false); }
  };

  const toggle = async (task) => {
    const done = !task.done;
    setTasks((list) => list.map((t) => (t._id === task._id ? { ...t, done } : t)));
    try { await api.planner.update(task._id, { done }); }
    catch (err) { toast(err.message, 'error'); load(); }
  };

  const remove = async (task) => {
    try {
      await api.planner.remove(task._id);
      setTasks((list) => list.filter((t) => t._id !== task._id));
    } catch (err) { toast(err.message, 'error'); }
  };

  const carryOver = async () => {
    const prev = new Date(`${date}T00:00:00`);
    prev.setDate(prev.getDate() - 1);
    const prevDay = ymd(prev);
    try {
      const previous = await api.planner.list(prevDay, prevDay);
      const unfinished = previous.filter((t) => !t.done && !tasks.some((x) => x.title === t.title && x.start === t.start));
      if (!unfinished.length) return toast('Nothing to carry over', 'info');
      const created = await Promise.all(unfinished.map((t) => api.planner.create({ date, title: t.title, start: t.start, end: t.end })));
      setTasks((list) => [...list, ...created].sort((a, b) => (a.start || '').localeCompare(b.start || '')));
      toast(`Carried over ${created.length} task(s)`);
    } catch (err) { toast(err.message, 'error'); }
  };

  const done = tasks.filter((t) => t.done).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="nf-grad-text text-2xl font-bold">Daily Planner</h1>
          <p className="text-sm text-[var(--nf-ink-soft)]">{fmtDate(`${date}T00:00:00`, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="nf-icon-btn" aria-label="Previous day" onClick={() => shift(-1)}><ChevronLeft size={18} /></button>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={() => setDate(todayYmd())}><CalendarDays size={16} /> Today</button>
          <button type="button" className="nf-icon-btn" aria-label="Next day" onClick={() => shift(1)}><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="nf-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">Schedule</h2>
            <div className="flex items-center gap-2 text-xs text-[var(--nf-ink-soft)]">
              <span>{done}/{tasks.length} done</span>
              <button type="button" className="nf-btn nf-btn-ghost px-2 py-1 text-xs" onClick={carryOver}>Carry over unfinished</button>
            </div>
          </div>

          {loading ? <div className="flex justify-center py-12"><Spinner /></div> : (
            <ul className="mt-3 divide-y divide-[var(--nf-line)]">
              {tasks.length === 0 && <li className="py-10 text-center text-sm text-[var(--nf-ink-soft)]">No tasks for this day yet.</li>}
              {tasks.map((task) => (
                <li key={task._id} className="flex items-center gap-3 py-3">
                  <input type="checkbox" className="h-4 w-4" checked={task.done} onChange={() => toggle(task)} aria-label={`Mark ${task.title} done`} />
                  <span className="w-24 shrink-0 text-xs tabular-nums text-[var(--nf-ink-soft)]">{task.start ? `${task.start}${task.end ? `–${task.end}` : ''}` : 'Anytime'}</span>
                  <span className={cn('flex-1 text-sm', task.done && 'line-through opacity-60')}>{task.title}</span>
                  <button type="button" className="nf-icon-btn nf-danger-hover" aria-label={`Delete ${task.title}`} onClick={() => remove(task)}><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="nf-card h-fit p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">Add a task</h2>
          <form onSubmit={add} className="mt-3 space-y-2">
            <input className="nf-input" placeholder="Task" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} aria-label="Task" />
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-[var(--nf-ink-soft)]">Start
                <input type="time" className="nf-input mt-1" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              </label>
              <label className="text-xs text-[var(--nf-ink-soft)]">End
                <input type="time" className="nf-input mt-1" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
              </label>
            </div>
            <button type="submit" className="nf-btn nf-btn-primary w-full" disabled={adding}><Plus size={16} /> Add</button>
          </form>
        </section>
      </div>
    </div>
  );
}
