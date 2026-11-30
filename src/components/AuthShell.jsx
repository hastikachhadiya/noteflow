import { Link } from 'react-router-dom';
import { Moon, Sparkles, StickyNote, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme';

export default function AuthShell({ title, subtitle, children, footer }) {
  const { theme, toggle } = useTheme();

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="nf-hero relative hidden flex-col justify-between overflow-hidden p-10 lg:flex">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full" style={{ background: 'radial-gradient(circle, rgba(16,185,129,.35), transparent 70%)' }} />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full" style={{ background: 'radial-gradient(circle, rgba(14,165,233,.22), transparent 70%)' }} />
        <div className="flex items-center gap-2 text-lg font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: 'var(--nf-brand)', color: '#052e22' }}>
            <StickyNote size={20} />
          </span>
          NoteFlow
        </div>

        <div className="max-w-md">
          <h2 className="text-3xl font-bold leading-tight">Every note, plan and idea — in one calm place.</h2>
          <p className="mt-3 text-sm text-[var(--nf-ink-soft)]">
            Markdown notes, a daily planner, kanban, calendar and an AI assistant — synced to your own MongoDB.
          </p>
          <ul className="mt-6 space-y-2 text-sm">
            {['Notes with tags, colours and versions', 'Planner, kanban and calendar in one flow', 'AI summaries and action items, online or offline'].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Sparkles size={14} style={{ color: 'var(--nf-brand)' }} />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-[var(--nf-ink-soft)]">Your notes stay in your database. No third-party cloud.</p>
      </aside>

      <main className="nf-page flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <span className="grid h-8 w-8 place-items-center rounded-xl" style={{ background: 'var(--nf-brand)', color: '#052e22' }}><StickyNote size={18} /></span>
              NoteFlow
            </Link>
            <button type="button" className="nf-icon-btn" aria-label="Toggle theme" onClick={toggle}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
          <div className="nf-card p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-2">
              <div>
                <h1 className="text-2xl font-bold">{title}</h1>
                {subtitle && <p className="mt-1 text-sm text-[var(--nf-ink-soft)]">{subtitle}</p>}
              </div>
              <button type="button" className="nf-icon-btn hidden lg:inline-flex" aria-label="Toggle theme" onClick={toggle}>
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
            {children}
          </div>
          {footer && <div className="mt-4 text-center text-sm text-[var(--nf-ink-soft)]">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
