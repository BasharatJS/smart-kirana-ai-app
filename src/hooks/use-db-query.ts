import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { useAppStore } from '@/store/app-store';

/**
 * Runs a SQLite query and re-runs it when the screen regains focus,
 * when `deps` change, or after any write that called `bumpData()`.
 * `deps` must be JSON-serialisable (search text, filters, ids).
 */
export function useDbQuery<T>(fn: (db: SQLiteDatabase) => Promise<T>, deps: unknown[] = []) {
  const db = useSQLiteContext();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [focusTick, setFocusTick] = useState(0);
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const depsKey = JSON.stringify(deps);

  useFocusEffect(useCallback(() => setFocusTick((t) => t + 1), []));

  useEffect(() => {
    let alive = true;
    fn(db)
      .then((d) => {
        if (alive) {
          setData(d);
          setError(null);
        }
      })
      .catch((e) => alive && setError(e instanceof Error ? e : new Error(String(e))));
    return () => {
      alive = false;
    };
    // fn is recreated every render; depsKey captures what it actually depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, dataVersion, focusTick, depsKey]);

  return { data, error, loading: data === undefined && !error };
}
