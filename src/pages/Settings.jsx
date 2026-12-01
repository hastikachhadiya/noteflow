import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Save } from '../lib/icons';
import { api } from '../lib/api';
import { useTheme } from '../lib/theme';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/ui';

const LS = {
  motion: 'noteflow:motion',
  aiBackend: 'noteflow:aiBackend',
  aiModel: 'noteflow:aiModel',
};

export default function Settings() {
  const toast = useToast();
  const { logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [motion, setMotion] = useState(() => localStorage.getItem(LS.motion) === 'reduced');
  const [ai, setAi] = useState({ backend: localStorage.getItem(LS.aiBackend) || '', model: localStorage.getItem(LS.aiModel) || '' });
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('nf-no-motion', motion);
    localStorage.setItem(LS.motion, motion ? 'reduced' : 'system');
  }, [motion]);

  useEffect(() => {
    api.settings.get()
      .then((s) => {
        if (s.aiBackend) setAi((prev) => ({ backend: prev.backend || s.aiBackend, model: prev.model || s.aiModel }));
        if (s.theme && s.theme !== theme) setTheme(s.theme);
        if (s.motion === 'reduced') setMotion(true);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setSaving(true);
    localStorage.setItem(LS.aiBackend, ai.backend.trim());
    localStorage.setItem(LS.aiModel, ai.model.trim());
    try {
      await api.settings.update({ theme, motion: motion ? 'reduced' : 'system', lang: 'en', aiBackend: ai.backend.trim(), aiModel: ai.model.trim() });
      toast('Settings saved');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setStatus('Testing…');
    try {
      const health = await api.health();
      setStatus(health.ai ? 'Server reachable — AI key configured.' : 'Server reachable, but DEEPSEEK_API_KEY is not set on the server.');
    } catch (err) {
      setStatus(err.message);
    }
  };

  const reset = async () => {
    Object.values(LS).forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem('noteflow:theme');
    await logout().catch(() => {});
    window.location.assign('/login');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="nf-grad-text text-2xl font-bold">Settings</h1>
        <p className="text-sm text-[var(--nf-ink-soft)]">Theme, accessibility and AI configuration.</p>
      </div>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">Theme</h2>
        <fieldset className="mt-3 flex gap-4">
          {['dark', 'light'].map((value) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 text-sm capitalize">
              <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} />
              {value}
            </label>
          ))}
        </fieldset>
        <p className="mt-2 text-xs text-[var(--nf-ink-soft)]">Saved instantly.</p>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">Language</h2>
        <label className="mt-3 block max-w-xs text-sm">
          <span className="sr-only">Language</span>
          <select className="nf-input" defaultValue="en" aria-label="Language">
            <option value="en">English</option>
            <option value="es" disabled>Español (coming soon)</option>
          </select>
        </label>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">Accessibility</h2>
        <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" className="h-4 w-4" checked={motion} onChange={(e) => setMotion(e.target.checked)} />
          <span>Reduce motion</span>
        </label>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">AI Assistant</h2>
        <p className="mt-1 text-xs text-[var(--nf-ink-soft)]">The server holds the API key. Optionally point the UI at another backend.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Backend URL
            <input type="url" className="nf-input mt-1" placeholder="http://localhost:5000" value={ai.backend} onChange={(e) => setAi({ ...ai, backend: e.target.value })} />
          </label>
          <label className="block text-sm font-medium">
            Model
            <input className="nf-input mt-1" placeholder="deepseek-chat" value={ai.model} onChange={(e) => setAi({ ...ai, model: e.target.value })} />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="nf-btn nf-btn-primary" onClick={save} disabled={saving}><Save size={16} /> Save settings</button>
          <button type="button" className="nf-btn nf-btn-ghost" onClick={test}>Test connection</button>
          {status && <span className="text-xs text-[var(--nf-ink-soft)]">{status}</span>}
        </div>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">About NoteFlow</h2>
        <p className="mt-2 text-sm text-[var(--nf-ink-soft)]">
          React client + Express/MongoDB API. Notes, planner, versions and settings are stored in your database.
        </p>
        <div className="mt-3 flex items-center gap-2 text-xs text-[var(--nf-ink-soft)]">
          <CheckCircle2 size={14} style={{ color: 'var(--nf-brand)' }} /> v2.0
        </div>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-base font-semibold">Reset</h2>
        <p className="mt-1 text-sm text-[var(--nf-ink-soft)]">Clears local preferences and signs you out. Your notes stay in the database.</p>
        <button type="button" className="nf-btn nf-btn-danger mt-3" onClick={reset}><RotateCcw size={16} /> Reset app</button>
      </section>
    </div>
  );
}
