"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface FetchState<T> {
  key: string;
  depsKey: string;
  data: T | null;
  error: Error | null;
}

/**
 * Small data-fetching hook: { data, error, loading, reload }.
 * `deps` must be JSON-serialisable (ids, strings…); a change triggers a refetch.
 */
export function useFetch<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [tick, setTick] = useState(0);
  const depsKey = JSON.stringify(deps);
  const key = `${depsKey}#${tick}`;
  const [state, setState] = useState<FetchState<T>>({ key: "", depsKey: "", data: null, error: null });

  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    let cancelled = false;
    fetcherRef.current().then(
      (data) => !cancelled && setState({ key, depsKey, data, error: null }),
      (error: Error) =>
        !cancelled && setState((s) => ({ key, depsKey, data: s.depsKey === depsKey ? s.data : null, error })),
    );
    return () => {
      cancelled = true;
    };
  }, [key, depsKey]);

  const loading = state.key !== key;
  const reload = useCallback(() => setTick((n) => n + 1), []);

  return {
    // keep showing the previous data during a reload, but never data from other deps
    data: state.depsKey === depsKey ? state.data : null,
    error: loading ? null : state.error,
    loading,
    reload,
  };
}
