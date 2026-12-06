/**
 * One reading from the API with its four states: loading, error, empty (the
 * caller decides what empty means) and full. `reload` asks again and
 * `set` replaces the data when a live topic brings a newer reading.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export interface Resource<T> {
  data?: T;
  loading: boolean;
  failed: boolean;
  reload(): void;
  set(data: T): void;
}

export function useResource<T>(load: () => Promise<T>, deps: readonly unknown[]): Resource<T> {
  const [state, setState] = useState<{ data?: T; loading: boolean; failed: boolean }>({ loading: true, failed: false });
  const [turn, setTurn] = useState(0);
  const loader = useRef(load);
  loader.current = load;

  useEffect(() => {
    let stale = false;
    setState((current) => ({ data: current.data, loading: true, failed: false }));
    loader.current().then(
      (data) => {
        if (!stale) setState({ data, loading: false, failed: false });
      },
      () => {
        if (!stale) setState({ loading: false, failed: true });
      },
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, turn]);

  const reload = useCallback(() => setTurn((value) => value + 1), []);
  const set = useCallback((data: T) => setState({ data, loading: false, failed: false }), []);
  return { ...state, reload, set };
}
