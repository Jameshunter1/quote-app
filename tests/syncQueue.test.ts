import { describe, expect, it } from 'vitest';

import {
  canAttemptRemoteSync,
  createOutboxItem,
  pendingOutboxItems,
  processOutboxQueue,
  resolveSyncStatus,
} from '../src/domain/syncQueue';
import type { OutboxItem } from '../src/domain/types';

function item(id: string, createdAt: string): OutboxItem {
  return createOutboxItem({
    id,
    entityType: 'job',
    entityId: id,
    operation: 'upsert',
    payload: { id },
    now: createdAt,
  });
}

describe('offline sync queue', () => {
  it('keeps mutations pending while offline', async () => {
    const queue = [item('a', '2026-12-23T10:00:00.000Z')];
    const result = await processOutboxQueue(
      queue,
      { isOnline: false, supabaseConfigured: true, signedIn: true },
      { push: async () => undefined },
      () => '2026-12-23T10:01:00.000Z',
    );

    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe('offline');
    expect(result.items[0].status).toBe('pending');
    expect(resolveSyncStatus({ isOnline: false, supabaseConfigured: true, signedIn: true }, result.items)).toBe(
      'Offline',
    );
  });

  it('does not call the remote client in local mode', async () => {
    let pushes = 0;
    const result = await processOutboxQueue(
      [item('a', '2026-12-23T10:00:00.000Z')],
      { isOnline: true, supabaseConfigured: false, signedIn: false },
      {
        push: async () => {
          pushes += 1;
        },
      },
      () => '2026-12-23T10:01:00.000Z',
    );

    expect(pushes).toBe(0);
    expect(result.skipReason).toBe('unconfigured');
    expect(canAttemptRemoteSync({ isOnline: true, supabaseConfigured: false, signedIn: false })).toBe(false);
    expect(resolveSyncStatus({ isOnline: true, supabaseConfigured: false, signedIn: false }, result.items)).toBe(
      'Synced',
    );
  });

  it('syncs pending items in creation order when online', async () => {
    const pushed: string[] = [];
    const result = await processOutboxQueue(
      [item('b', '2026-12-23T10:02:00.000Z'), item('a', '2026-12-23T10:01:00.000Z')],
      { isOnline: true, supabaseConfigured: true, signedIn: true },
      {
        push: async (entry) => {
          pushed.push(entry.id);
        },
      },
      () => '2026-12-23T10:03:00.000Z',
    );

    expect(pushed).toEqual(['a', 'b']);
    expect(result.processed).toBe(2);
    expect(result.items.every((entry) => entry.status === 'done')).toBe(true);
    expect(pendingOutboxItems(result.items)).toHaveLength(0);
    expect(resolveSyncStatus({ isOnline: true, supabaseConfigured: true, signedIn: true }, result.items)).toBe('Synced');
  });

  it('marks a failed upload without dropping later items from the queue', async () => {
    const result = await processOutboxQueue(
      [item('a', '2026-12-23T10:01:00.000Z'), item('b', '2026-12-23T10:02:00.000Z')],
      { isOnline: true, supabaseConfigured: true, signedIn: true },
      {
        push: async (entry) => {
          if (entry.id === 'a') {
            throw new Error('upload failed');
          }
        },
      },
      () => '2026-12-23T10:03:00.000Z',
    );

    expect(result.failed).toBe(1);
    expect(result.processed).toBe(1);
    expect(result.items.find((entry) => entry.id === 'a')?.status).toBe('failed');
    expect(result.items.find((entry) => entry.id === 'b')?.status).toBe('done');
    expect(resolveSyncStatus({ isOnline: true, supabaseConfigured: true, signedIn: true }, result.items)).toBe(
      'Pending Sync',
    );
  });
});
