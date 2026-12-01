import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';

const CountsContext = createContext({ counts: { total: 0, pinned: 0, archived: 0, trashed: 0 }, refresh: () => {} });
const EMPTY = { total: 0, pinned: 0, archived: 0, trashed: 0 };

export function CountsProvider({ children }) {
  const { user } = useAuth();
  const [counts, setCounts] = useState(EMPTY);

  const refresh = useCallback(async () => {
    if (!user) { setCounts(EMPTY); return; }
    try { setCounts(await api.notes.counts()); } catch { /* keep previous */ }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  const value = useMemo(() => ({ counts, refresh }), [counts, refresh]);
  return <CountsContext.Provider value={value}>{children}</CountsContext.Provider>;
}

export const useCounts = () => useContext(CountsContext);
