import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import * as Network from 'expo-network';

import { listOutbox } from '@/db/repository';
import { resolveSyncStatus, type SyncEnvironment } from '@/domain/syncQueue';
import type { SyncStatusLabel } from '@/domain/types';
import { isSupabaseConfigured } from '@/services/config';
import { readSyncEnvironment, syncPendingChanges } from '@/services/syncEngine';
import { getSignedInUserId } from '@/services/supabase';

interface AppStateValue {
  revision: number;
  refresh: () => void;
  syncStatus: SyncStatusLabel;
  localMode: boolean;
  syncNow: () => Promise<void>;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [revision, setRevision] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatusLabel>('Offline');
  const [localMode, setLocalMode] = useState(!isSupabaseConfigured());

  const updateStatus = useCallback(async () => {
    const env: SyncEnvironment = await readSyncEnvironment();
    const signedIn = Boolean(await getSignedInUserId());
    const items = await listOutbox(db);
    setLocalMode(!env.supabaseConfigured || !signedIn);
    setSyncStatus(resolveSyncStatus({ ...env, signedIn }, items));
  }, [db]);

  const refresh = useCallback(() => {
    setRevision((value) => value + 1);
    void updateStatus();
  }, [updateStatus]);

  const syncNow = useCallback(async () => {
    try {
      await syncPendingChanges(db);
    } finally {
      await updateStatus();
      refresh();
    }
  }, [db, refresh, updateStatus]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      await updateStatus();
      if (!cancelled) {
        await syncNow();
      }
    };
    void run();
    const subscription = Network.addNetworkStateListener(() => {
      void syncNow();
    });
    const timer = setInterval(() => {
      void syncNow();
    }, 20000);
    return () => {
      cancelled = true;
      subscription.remove();
      clearInterval(timer);
    };
  }, [syncNow, updateStatus]);

  const value = useMemo(
    () => ({ revision, refresh, syncStatus, localMode, syncNow }),
    [revision, refresh, syncStatus, localMode, syncNow],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (!value) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return value;
}
