import type { EntityType, OutboxItem, OutboxOperation, OutboxStatus, SyncStatusLabel } from './types';

export interface SyncEnvironment {
  isOnline: boolean;
  supabaseConfigured: boolean;
  signedIn: boolean;
}

export function createOutboxItem(input: {
  id: string;
  entityType: EntityType;
  entityId: string;
  operation: OutboxOperation;
  payload: unknown;
  now: string;
}): OutboxItem {
  return {
    id: input.id,
    entityType: input.entityType,
    entityId: input.entityId,
    operation: input.operation,
    payload: JSON.stringify(input.payload),
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function pendingOutboxItems(items: OutboxItem[]): OutboxItem[] {
  return items
    .filter((item) => item.status === 'pending' || item.status === 'failed' || item.status === 'in_progress')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export function canAttemptRemoteSync(env: SyncEnvironment): boolean {
  return env.isOnline && env.supabaseConfigured && env.signedIn;
}

export function resolveSyncStatus(env: SyncEnvironment, items: OutboxItem[]): SyncStatusLabel {
  if (!env.isOnline) {
    return 'Offline';
  }
  if (!env.supabaseConfigured || !env.signedIn) {
    return 'Synced';
  }
  return pendingOutboxItems(items).length > 0 ? 'Pending Sync' : 'Synced';
}

export function markInProgress(item: OutboxItem, now: string): OutboxItem {
  return {
    ...item,
    status: 'in_progress',
    attempts: item.attempts + 1,
    updatedAt: now,
  };
}

export function markDone(item: OutboxItem, now: string): OutboxItem {
  return {
    ...item,
    status: 'done',
    lastError: null,
    updatedAt: now,
  };
}

export function markFailed(item: OutboxItem, error: string, now: string): OutboxItem {
  return {
    ...item,
    status: 'failed',
    lastError: error,
    updatedAt: now,
  };
}

export function resetStuckInProgress(items: OutboxItem[], now: string): OutboxItem[] {
  return items.map((item) =>
    item.status === 'in_progress'
      ? { ...item, status: 'pending' as OutboxStatus, updatedAt: now }
      : item,
  );
}

export interface RemoteSyncClient {
  push(item: OutboxItem): Promise<void>;
}

export interface ProcessQueueResult {
  items: OutboxItem[];
  processed: number;
  failed: number;
  skipped: boolean;
  skipReason: 'offline' | 'unconfigured' | 'signed-out' | null;
}

export async function processOutboxQueue(
  items: OutboxItem[],
  env: SyncEnvironment,
  client: RemoteSyncClient,
  now: () => string,
): Promise<ProcessQueueResult> {
  const recovered = resetStuckInProgress(items, now());
  if (!env.isOnline) {
    return { items: recovered, processed: 0, failed: 0, skipped: true, skipReason: 'offline' };
  }
  if (!env.supabaseConfigured) {
    return { items: recovered, processed: 0, failed: 0, skipped: true, skipReason: 'unconfigured' };
  }
  if (!env.signedIn) {
    return { items: recovered, processed: 0, failed: 0, skipped: true, skipReason: 'signed-out' };
  }

  const next = [...recovered];
  let processed = 0;
  let failed = 0;

  for (const pending of pendingOutboxItems(next)) {
    const index = next.findIndex((item) => item.id === pending.id);
    if (index < 0) {
      continue;
    }
    next[index] = markInProgress(next[index], now());
    try {
      await client.push(next[index]);
      next[index] = markDone(next[index], now());
      processed += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sync failed';
      next[index] = markFailed(next[index], message, now());
      failed += 1;
    }
  }

  return { items: next, processed, failed, skipped: false, skipReason: null };
}
