import { useCallback, useEffect, useRef, useState } from 'react';

// Fetch helper with loading / error / reload. `fn` receives an AbortSignal.
export function useFetch(fn, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const fnRef = useRef(fn); fnRef.current = fn;
  const seq = useRef(0);
  const run = useCallback(async ({ silent = false } = {}) => {
    const id = ++seq.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fnRef.current();
      if (id === seq.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ data: silent ? s.data : null, error, loading: false }));
    }
  }, []);
  useEffect(() => { if (enabled) run(); else setState({ data: null, error: null, loading: false }); }, [enabled, run, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload: run, setData };
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useTitle(t) { useEffect(() => { document.title = t ? `${t} · ePlanner` : 'ePlanner'; }, [t]); }
