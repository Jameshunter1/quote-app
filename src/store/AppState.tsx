import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import * as Network from 'expo-network';

import { listOutbox } from '@/db/repository';
import { canAttemptRemoteSync, resolveSyncStatus, type SyncEnvironment } from '@/domain/syncQueue';
import type { SyncStatusLabel } from '@/domain/types';
import { isSupabaseConfigured } from '@/services/config';
import { readSyncEnvironment, syncPendingChanges } from '@/services/syncEngine';
import { getSignedInUserId } from '@/services/supabase';

interface AppStateValue {
  revision: number;
  refresh: () => void;
  syncStatus: SyncStatusLabel;
  localMode: boolean;
  lastSettledAt: string | null;
  syncNow: () => Promise<void>;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [revision, setRevision] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatusLabel>('Offline');
  const [localMode, setLocalMode] = useState(!isSupabaseConfigured());
  const [lastSettledAt, setLastSettledAt] = useState<string | null>(null);

  const updateStatus = useCallback(async () => {
    const env: SyncEnvironment = await readSyncEnvironment();
    const signedIn = Boolean(await getSignedInUserId());
    const items = await listOutbox(db);
    setLocalMode(!env.supabaseConfigured || !signedIn);
    const nextStatus = resolveSyncStatus({ ...env, signedIn }, items);
    setSyncStatus(nextStatus);
    if (nextStatus === 'Synced') {
      setLastSettledAt((current) => current ?? new Date().toISOString());
    }
  }, [db]);

  const refresh = useCallback(() => {
    setRevision((value) => value + 1);
    setLastSettledAt(new Date().toISOString());
    void updateStatus();
  }, [updateStatus]);

  const syncNow = useCallback(async () => {
    try {
      await syncPendingChanges(db);
      const env = await readSyncEnvironment();
      const signedIn = Boolean(await getSignedInUserId());
      if (canAttemptRemoteSync({ ...env, signedIn })) {
        setLastSettledAt(new Date().toISOString());
      }
    } finally {
      await updateStatus();
      setRevision((value) => value + 1);
    }
  }, [db, updateStatus]);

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
    () => ({ revision, refresh, syncStatus, localMode, lastSettledAt, syncNow }),
    [revision, refresh, syncStatus, localMode, lastSettledAt, syncNow],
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
