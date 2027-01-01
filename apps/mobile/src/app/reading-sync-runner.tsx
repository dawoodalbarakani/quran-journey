import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { syncPendingReadingChanges } from '../database/sync-service';

export function ReadingSyncRunner() {
  const database = useSQLiteContext();
  const running = useRef(false);
  const sync = useCallback(async () => {
    if (running.current || !process.env.EXPO_PUBLIC_API_URL) return;
    running.current = true;
    try { await syncPendingReadingChanges(database); } catch { /* Keep the durable outbox for the next retry. */ }
    finally { running.current = false; }
  }, [database]);

  useEffect(() => {
    void sync();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void sync(); });
    const interval = setInterval(() => { if (AppState.currentState === 'active') void sync(); }, 60_000);
    return () => { subscription.remove(); clearInterval(interval); };
  }, [sync]);
  return null;
}
