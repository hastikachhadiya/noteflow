import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { offlineReply } from '../lib/offline-ai';
import { useToast, Spinner } from '../lib/ui';
import { cn } from '../lib/utils';

const SUGGESTIONS = [
  'What are my open tasks?',
  'Summarize my notes',
  'Key points from my notes',
  'What is overdue?',
  'What is on my schedule?',
];

export default function Assistant() {
  const toast = useToast();
  const [mode, setMode] = useState(null); // 'server' | 'offline' | null
  const [notes, setNotes] = useState([]);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hi! I can summarize your notes, list tasks, find overdue items and answer questions about your workspace.' },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    api.health()
      .then((h) => setMode(h.ai ? 'server' : 'offline'))
      .catch(() => setMode('offline'));
    api.notes.list().then(setNotes).catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  const send = async (text = input) => {
    const prompt = text.trim();
    if (!prompt || busy) return;
    setInput('');
    const history = [...messages, { role: 'user', content: prompt }];
    setMessages(history);
    setBusy(true);
    try {
      let reply;
      if (mode === 'server') {
        const payload = history.filter((m) => m.role === 'user' || m.role === 'assistant').map(({ role, content }) => ({ role, content }));
        const data = await api.assistant(payload, { temperature: 0.4 });
        reply = data.content;
      } else {
        reply = offlineReply(prompt, notes);
      }
      setMessages((list) => [...list, { role: 'assistant', content: reply }]);
    } catch (err) {
      if (err.status === 503) {
        setMode('offline');
        setMessages((list) => [...list, { role: 'assistant', content: offlineReply(prompt, notes) }]);
      } else {
        toast(err.message, 'error');
        setMessages((list) => [...list, { role: 'assistant', content: 'Sorry, something went wrong. Please try again.' }]);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="nf-grad-text flex items-center gap-2 text-2xl font-bold"><Sparkles size={22} style={{ color: 'var(--nf-brand)' }} /> AI Assistant</h1>          <p className="text-sm text-[var(--nf-ink-soft)]">Chat with your notes, summarize and extract tasks.</p>
        </div>
        <span className="nf-chip">
          {mode === null ? 'Checking…' : mode === 'server' ? 'Live AI' : 'Offline mode'}
        </span>
      </div>

      <section className="nf-card flex h-[60vh] min-h-80 flex-col p-4">
        <div className="flex-1 space-y-3 overflow-auto pr-1">
          {messages.map((message, index) => (
            <div key={index} className={cn('flex items-start', message.role === 'user' ? 'justify-end' : 'justify-start')}>
              {message.role === 'assistant' && (
                <span className="nf-avatar mr-2 mt-0.5 h-7 w-7 shrink-0"><Sparkles size={13} /></span>
              )}
              <div
                className={cn('max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm', message.role === 'user' ? 'nf-bubble-user font-medium' : '')}
                style={message.role === 'user' ? undefined : { background: 'var(--nf-input)' }}
              >
                {message.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="nf-typing" aria-label="Assistant is typing"><span /><span /><span /></div>
          )}
          <div ref={endRef} />
        </div>

        <div className="mt-3 border-t border-[var(--nf-line)] pt-3">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="nf-chip hover:bg-[var(--nf-hover)]" onClick={() => send(s)} disabled={busy}>{s}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
            <input
              className="nf-input"
              placeholder="Ask anything, or type /tasks, /summarize, /keypoints…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Message"
            />
            <button type="submit" className="nf-btn nf-btn-primary" disabled={busy || !input.trim()} aria-label="Send">
              {busy ? <Spinner size={16} /> : <Send size={16} />}
            </button>
          </form>
          <div className="mt-2 flex items-center justify-between text-xs text-[var(--nf-ink-soft)]">
            <span>{mode === 'offline' ? 'Offline engine — add DEEPSEEK_API_KEY on the server for full AI.' : 'Answers use your saved notes.'}</span>
            <Link to="/new" className="hover:underline">＋ New note</Link>
          </div>
        </div>
      </section>

      <p className="text-center text-xs text-[var(--nf-ink-soft)]">{notes.length} note(s) available as context</p>
    </div>
  );
}
