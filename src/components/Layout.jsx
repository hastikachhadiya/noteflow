import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Archive, Bell, CalendarDays, ClipboardList, LayoutDashboard, LogOut, Menu, Moon, Plus, Settings,
  Sparkles, SquareKanban, StickyNote, Sun, Trash2, UserRound, X,
} from '../lib/icons';
import { useAuth } from '../lib/auth';
import { useCounts } from '../lib/data';
import { useTheme } from '../lib/theme';
import { api } from '../lib/api';
import { fmtDateTime, noteId } from '../lib/utils';
import ShinyText from './reactbits/ShinyText';

const LINKS = [
  { to: '/', label: 'Notes', icon: StickyNote, count: 'total', end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/planner', label: 'Daily Planner', icon: ClipboardList },
  { to: '/kanban', label: 'Kanban', icon: SquareKanban },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/archive', label: 'Archive', icon: Archive, count: 'archived' },
  { to: '/trash', label: 'Trash', icon: Trash2, count: 'trashed' },
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="hidden text-right leading-tight sm:block">
      <div className="text-[.68rem] font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">
        {now.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
      </div>
      <div className="text-sm font-semibold tabular-nums">
        {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2 font-semibold" aria-label="NoteFlow home">
      <span className="grid h-8 w-8 place-items-center rounded-xl" style={{ background: 'linear-gradient(135deg, #34d399, #059669)', color: '#052e22', boxShadow: '0 10px 24px -14px rgba(16,185,129,.9)' }}>
        <StickyNote size={18} />
      </span>
      <span className="text-lg"><ShinyText>NoteFlow</ShinyText></span>
    </Link>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { counts, refresh } = useCounts();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState(false);
  const [bell, setBell] = useState(false);
  const [reminders, setReminders] = useState([]);

  useEffect(() => {
    setDrawer(false);
    setBell(false);
    refresh();
  }, [location.pathname, refresh]);

  useEffect(() => {
    let alive = true;
    api.notes.list()
      .then((notes) => {
        if (!alive) return;
        const upcoming = notes
          .filter((n) => n.reminderAt)
          .sort((a, b) => new Date(a.reminderAt) - new Date(b.reminderAt));
        setReminders(upcoming);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [location.pathname]);

  const nav = useMemo(() => LINKS.map((link) => {
    const { to, label, icon: Icon, count, end } = link;
    return (
      <NavLink key={to} to={to} end={end} className="nf-side-link">
        <Icon size={16} className="shrink-0" />
        <span>{label}</span>
        {count && <span className="ml-auto rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: 'var(--nf-input)', color: 'var(--nf-ink-soft)' }}>{counts[count] ?? 0}</span>}
      </NavLink>
    );
  }), [counts]);

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="nf-glass sticky top-0 z-40 border-b border-[var(--nf-line)]">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <button type="button" className="nf-icon-btn lg:hidden" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer((v) => !v)}>
              <Menu size={20} />
            </button>
            <Brand />
          </div>
          <div className="flex items-center gap-1.5">
            <Clock />
            <div className="relative">
              <button type="button" className="nf-icon-btn relative" aria-label="Reminders" aria-expanded={bell} onClick={() => setBell((v) => !v)}>
                <Bell size={18} />
                {reminders.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[.6rem] font-bold text-white" style={{ background: 'var(--nf-brand)', color: '#052e22' }}>
                    {reminders.length}
                  </span>
                )}
              </button>
              {bell && (
                <div className="nf-panel absolute right-0 top-11 z-50 w-80 overflow-hidden text-sm shadow-xl">
                  <div className="border-b border-[var(--nf-line)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--nf-ink-soft)]">
                    Reminders
                  </div>
                  <ul className="max-h-72 overflow-auto">
                    {reminders.length === 0 && <li className="px-3 py-4 text-center text-[var(--nf-ink-soft)]">No upcoming reminders.</li>}
                    {reminders.map((note) => (
                      <li key={noteId(note)} className="border-b border-[var(--nf-line)] last:border-0">
                        <Link to={`/notes/${noteId(note)}`} className="block px-3 py-2 hover:bg-[var(--nf-hover)]">
                          <span className="block truncate font-medium">{note.title}</span>
                          <span className="block text-xs text-[var(--nf-ink-soft)]">{fmtDateTime(note.reminderAt)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <button type="button" className="nf-icon-btn" aria-label="Toggle theme" onClick={toggle}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button type="button" className="nf-btn nf-btn-ghost hidden px-2.5 py-1.5 text-xs sm:inline-flex" onClick={signOut} aria-label={`${user?.name || 'Account'} — log out`}>
              <span>{user?.name?.split(' ')[0] || 'Account'}</span>
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl gap-5 px-4 py-5 sm:px-6">
        {drawer && <button type="button" className="fixed inset-0 z-40 bg-black/50 lg:hidden" aria-label="Close menu" onClick={() => setDrawer(false)} />}
        <aside className={`nf-card nf-drawer fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto rounded-none border-l-0 p-3 lg:sticky lg:top-20 lg:z-auto lg:w-60 lg:self-start lg:rounded-2xl lg:border ${drawer ? 'nf-open' : ''}`} aria-label="Sidebar">
          <div className="mb-2 flex justify-end lg:hidden">
            <button type="button" className="nf-icon-btn" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={18} /></button>
          </div>
          <Link to="/new" className="nf-btn nf-btn-primary mb-3 w-full"><Plus size={16} /> New note</Link>
          <nav className="flex flex-col gap-1" aria-label="Main">{nav}</nav>
          <div className="mt-3 border-t border-[var(--nf-line)] pt-3">
            <p className="px-2 pb-1 text-[.62rem] font-semibold uppercase tracking-wider text-[var(--nf-ink-soft)]">Account</p>
            <div className="flex items-center gap-2 px-2 py-1">
              <span className="nf-avatar h-8 w-8 text-xs">{(user?.name || '?').trim().charAt(0).toUpperCase()}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="truncate text-xs text-[var(--nf-ink-soft)]">{user?.email}</p>
              </div>
            </div>
            <button type="button" className="nf-side-link w-full text-left" onClick={signOut}>
              <LogOut size={16} />
              <span>Log out</span>
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div key={location.pathname} className="nf-page"><Outlet /></div>
          <footer className="mt-8 text-center text-xs text-[var(--nf-ink-soft)]">
            Notes are stored in your NoteFlow database. © {new Date().getFullYear()} NoteFlow
          </footer>
        </main>
      </div>
    </div>
  );
}
