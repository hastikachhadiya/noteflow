import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from '../lib/icons';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^[A-Za-z ]+$/;
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;

export default function Signup() {
  const { signup } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', terms: false });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const strength = useMemo(() => {
    const p = form.password;
    const rules = [
      { label: 'At least 8 characters', ok: p.length >= 8 },
      { label: 'Uppercase letter', ok: /[A-Z]/.test(p) },
      { label: 'Lowercase letter', ok: /[a-z]/.test(p) },
      { label: 'Number', ok: /\d/.test(p) },
      { label: 'Symbol', ok: /[^A-Za-z0-9]/.test(p) },
    ];
    return { rules, score: rules.filter((r) => r.ok).length };
  }, [form.password]);

  const submit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (name.length < 2 || name.length > 50 || !NAME_RE.test(name)) return setError('Name must be 2–50 letters and spaces.');
    if (!EMAIL_RE.test(form.email)) return setError('Enter a valid email address.');
    if (form.password.length < 8 || !PASSWORD_RE.test(form.password)) return setError('Password needs 8+ characters with upper, lower, number and symbol.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    if (!form.terms) return setError('Please accept the terms to continue.');
    setError('');
    setBusy(true);
    try {
      const user = await signup({ name, email: form.email.trim(), password: form.password });
      toast(`Account created — welcome, ${user.name.split(' ')[0]}!`);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.status === 409 ? 'An account with this email already exists.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="One calm place for every note, plan and idea."
      footer={<>Already have an account? <Link to="/login" className="font-semibold" style={{ color: 'var(--nf-brand)' }}>Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <label className="block text-sm font-medium">
          Full name
          <input className="nf-input mt-1" autoComplete="name" value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(''); }} placeholder="Ada Lovelace" />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input type="email" className="nf-input mt-1" autoComplete="email" value={form.email} onChange={(e) => { setForm({ ...form, email: e.target.value }); setError(''); }} placeholder="you@example.com" />
        </label>
        <label className="block text-sm font-medium">
          Password
          <div className="relative mt-1">
            <input type={show ? 'text' : 'password'} className="nf-input pr-11" autoComplete="new-password" value={form.password} onChange={(e) => { setForm({ ...form, password: e.target.value }); setError(''); }} placeholder="Create a strong password" />
            <button type="button" className="nf-icon-btn absolute right-1 top-1" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
        <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-[.7rem]">
          {strength.rules.map((r) => (
            <li key={r.label} style={{ color: r.ok ? 'var(--nf-brand)' : 'var(--nf-ink-soft)' }}>{r.ok ? '✓' : '•'} {r.label}</li>
          ))}
        </ul>
        <label className="block text-sm font-medium">
          Confirm password
          <input type="password" className="nf-input mt-1" autoComplete="new-password" value={form.confirm} onChange={(e) => { setForm({ ...form, confirm: e.target.value }); setError(''); }} placeholder="Repeat your password" />
        </label>
        <label className="flex items-start gap-2 text-xs text-[var(--nf-ink-soft)]">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.terms} onChange={(e) => { setForm({ ...form, terms: e.target.checked }); setError(''); }} />
          <span>I agree to the Terms and Privacy Policy.</span>
        </label>
        {error && <p className="nf-err" role="alert">{error}</p>}
        <button type="submit" className="nf-btn nf-btn-primary w-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
