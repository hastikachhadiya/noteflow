import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="nf-card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="text-5xl font-bold" style={{ color: 'var(--nf-brand)' }}>404</p>
      <h1 className="mt-2 text-xl font-semibold">Page not found</h1>
      <p className="mt-1 text-sm text-[var(--nf-ink-soft)]">The page you are looking for does not exist or was moved.</p>
      <Link to="/" className="nf-btn nf-btn-primary mt-5">Back to Notes</Link>
    </div>
  );
}
