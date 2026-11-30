import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { Spinner } from '../lib/ui';
import {
  HOLIDAYS, TYPE_COLOR, WEEKDAYS, fmtDate, monthFestivals, monthGrid, noteDueYmd, noteId, todayYmd, ymd,
} from '../lib/utils';

export default function Calendar() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(todayYmd());
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    api.notes.list().then(setNotes).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const grid = useMemo(() => monthGrid(year, month), [year, month]);
  const festivals = useMemo(() => monthFestivals(year, month), [year, month]);
  const byDay = useMemo(() => {
    const map = {};
    notes.forEach((note) => {
      const key = noteDueYmd(note);
      if (key) (map[key] ||= []).push({ ...note, kind: 'due' });
      if (note.reminderAt) {
        const rkey = ymd(new Date(note.reminderAt));
        (map[rkey] ||= []).push({ ...note, kind: 'reminder' });
      }
    });
    return map;
  }, [notes]);

  const shift = (delta) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  const selectedNotes = byDay[selected] || [];
  const selectedHolidays = HOLIDAYS[selected] || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="nf-grad-text text-2xl font-bold">Indian Calendar</h1>
          <p className="text-sm text-[var(--nf-ink-soft)]">Festivals, holidays, due dates and reminders — Monday to Sunday.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="nf-chip">IST {now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false })}</span>
          <button type="button" className="nf-icon-btn" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={18} /></button>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={() => { setYear(today.getFullYear()); setMonth(today.getMonth()); setSelected(todayYmd()); }}>Today</button>
          <button type="button" className="nf-icon-btn" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="nf-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          <div className="flex flex-wrap gap-2 text-[.65rem] text-[var(--nf-ink-soft)]">
            {Object.entries(TYPE_COLOR).map(([type, color]) => (
              <span key={type} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: color }} />{type}</span>
            ))}
          </div>
        </div>

        {loading ? <div className="flex justify-center py-16"><Spinner /></div> : (
          <>
            <div className="grid grid-cols-7 gap-1 text-center text-[.65rem] font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">
              {WEEKDAYS.map((d) => <div key={d} className="py-1">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {grid.map((day) => {
                const key = ymd(day);
                const inMonth = day.getMonth() === month;
                const events = byDay[key] || [];
                const hols = HOLIDAYS[key] || [];
                const isToday = key === todayYmd();
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(key)}
                    className={`nf-day relative rounded-lg border border-[var(--nf-line)] p-1 text-left align-top ${inMonth ? '' : 'opacity-40'} ${isToday ? 'nf-day-today' : ''}`}
                    style={selected === key ? { background: 'var(--nf-brand-soft)' } : undefined}
                    aria-label={`${fmtDate(day)}${hols.length ? `, ${hols.map((h) => h.name).join(', ')}` : ''}`}
                  >
                    <span className="text-xs font-semibold">{day.getDate()}</span>
                    <span className="mt-0.5 block space-y-0.5">
                      {hols.slice(0, 2).map((h) => (
                        <span key={h.name} className="nf-event" style={{ background: `${TYPE_COLOR[h.type]}26`, color: TYPE_COLOR[h.type] }}>{h.name}</span>
                      ))}
                      {events.slice(0, 2).map((note) => (
                        <span key={`${noteId(note)}-${note.kind}`} className="nf-event" style={{ background: 'var(--nf-brand-soft)', color: 'var(--nf-brand)' }}>{note.title}</span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="nf-card p-4">
          <h2 className="text-sm font-semibold">{fmtDate(`${selected}T00:00:00`, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {selectedHolidays.map((h) => <li key={h.name} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: TYPE_COLOR[h.type] }} />{h.name} <span className="text-xs text-[var(--nf-ink-soft)]">({h.type})</span></li>)}
            {selectedNotes.map((note) => (
              <li key={`${noteId(note)}-${note.kind}`}>
                <Link to={`/notes/${noteId(note)}`} className="hover:underline">{note.title}</Link>
                <span className="ml-1 text-xs text-[var(--nf-ink-soft)]">{note.kind === 'due' ? 'due' : 'reminder'}</span>
              </li>
            ))}
            {selectedHolidays.length === 0 && selectedNotes.length === 0 && <li className="text-[var(--nf-ink-soft)]">Nothing on this day.</li>}
          </ul>
        </section>

        <section className="nf-card p-4">
          <h2 className="text-sm font-semibold">{new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long' })} — festivals &amp; holidays</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {festivals.map((f) => (
              <li key={`${f.date}-${f.name}`} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-xs tabular-nums text-[var(--nf-ink-soft)]">{f.date.slice(8)}</span>
                <span className="h-2 w-2 rounded-full" style={{ background: TYPE_COLOR[f.type] }} />
                {f.name}
              </li>
            ))}
            {festivals.length === 0 && <li className="text-[var(--nf-ink-soft)]">No festivals this month.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
