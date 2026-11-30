import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const toast = useCallback((message, type = 'success') => {
    const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    setItems((list) => [...list, { id, message, type }]);
    setTimeout(() => setItems((list) => list.filter((item) => item.id !== id)), 4200);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-[110] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
        {items.map((item) => {
          const Icon = item.type === 'error' ? AlertCircle : item.type === 'info' ? Info : CheckCircle2;
          return (
            <div key={item.id} className="nf-panel flex items-start gap-2 p-3 text-sm shadow-xl">
              <Icon size={18} className="mt-0.5 shrink-0" style={{ color: item.type === 'error' ? 'var(--nf-danger)' : 'var(--nf-brand)' }} />
              <span className="flex-1">{item.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ------------------------------------------------------------------ */

export function Modal({ open, onClose, title, children, footer, maxWidth = 'max-w-lg' }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const timer = setTimeout(() => panelRef.current?.querySelector('button, [href], input, select, textarea')?.focus(), 0);
    return () => { document.removeEventListener('keydown', onKey); clearTimeout(timer); };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={title} className={`nf-panel w-full ${maxWidth} max-h-[85vh] overflow-auto p-5 shadow-2xl`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" className="nf-icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    setState({ confirmText: 'Confirm', cancelText: 'Cancel', danger: false, ...opts, resolve });
  }), []);

  const close = (value) => {
    state?.resolve(value);
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(state)}
        onClose={() => close(false)}
        title={state?.title || ''}
        maxWidth="max-w-sm"
        footer={(
          <>
            <button type="button" className="nf-btn nf-btn-ghost" onClick={() => close(false)}>{state?.cancelText}</button>
            <button type="button" className={`nf-btn ${state?.danger ? 'nf-btn-danger' : 'nf-btn-primary'}`} onClick={() => close(true)}>{state?.confirmText}</button>
          </>
        )}
      >
        <p className="text-sm text-[var(--nf-ink-soft)]">{state?.message}</p>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);

/* ------------------------------------------------------------------ */

export function Spinner({ size = 18 }) {
  return <span className="inline-block animate-spin rounded-full border-2 border-[var(--nf-line)] border-t-[var(--nf-brand)]" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="nf-card col-span-full flex flex-col items-center gap-2 px-6 py-14 text-center">
      {Icon && <Icon size={34} style={{ color: 'var(--nf-brand)' }} />}
      <h2 className="text-lg font-semibold">{title}</h2>
      {message && <p className="max-w-sm text-sm text-[var(--nf-ink-soft)]">{message}</p>}
      {action}
    </div>
  );
}
