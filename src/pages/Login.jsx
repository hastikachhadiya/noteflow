import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from '../lib/icons';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(form.email)) return setError('Enter a valid email address.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    setError('');
    setBusy(true);
    try {
      const user = await login({ email: form.email.trim(), password: form.password });
      toast(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.status === 401 ? 'Email or password is incorrect.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Pick up where you left off."
      footer={<>New to NoteFlow? <Link to="/signup" className="font-semibold" style={{ color: 'var(--nf-brand)' }}>Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            className="nf-input mt-1"
            autoComplete="email"
            value={form.email}
            onChange={(e) => { setForm({ ...form, email: e.target.value }); setError(''); }}
            placeholder="you@example.com"
            aria-invalid={Boolean(error)}
          />
        </label>
        <label className="block text-sm font-medium">
          Password
          <div className="relative mt-1">
            <input
              type={show ? 'text' : 'password'}
              className="nf-input pr-11"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => { setForm({ ...form, password: e.target.value }); setError(''); }}
              placeholder="Your password"
              aria-invalid={Boolean(error)}
            />
            <button type="button" className="nf-icon-btn absolute right-1 top-1" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
        {error && <p className="nf-err" role="alert">{error}</p>}
        <button type="submit" className="nf-btn nf-btn-primary w-full" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthShell>
  );
}
