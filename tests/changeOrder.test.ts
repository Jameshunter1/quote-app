import { describe, expect, it } from 'vitest';

import {
  ChangeOrderLockedError,
  applyChangeOrderPatch,
  canonicalChangeOrderPayload,
  isChangeOrderLocked,
  signChangeOrder,
  verifySignedChangeOrder,
} from '../src/domain/changeOrder';
import type { ChangeOrder } from '../src/domain/types';

const draft: ChangeOrder = {
  id: 'co-1',
  jobId: 'job-1',
  title: 'Replace rotten decking',
  description: 'Found soft plywood after tear-off',
  priceDeltaCents: 45000,
  status: 'draft',
  locked: false,
  customerName: null,
  signatureSvg: null,
  signedAtUtc: null,
  signedAtLocal: null,
  contentHash: null,
  createdAt: '2026-12-23T11:00:00.000Z',
  updatedAt: '2026-12-23T11:00:00.000Z',
};

const photos = [{ id: 'p1', localUri: 'file://photo.jpg' }];

function fakeHash(payload: string): string {
  return `hash:${payload.length}`;
}

describe('signed change-order immutability', () => {
  it('locks a signed change order and stores proof fields', () => {
    const signed = signChangeOrder(
      draft,
      photos,
      {
        customerName: 'Alex Chen',
        signatureSvg: '<svg id="sig" />',
        signedAtUtc: '2026-12-23T15:04:05.000Z',
        signedAtLocal: 'Dec 23, 2026, 10:04:05 a.m. EST',
      },
      'pending',
    );
    const hash = fakeHash(canonicalChangeOrderPayload(signed, photos));
    const locked = { ...signed, contentHash: hash };

    expect(locked.status).toBe('signed');
    expect(locked.locked).toBe(true);
    expect(isChangeOrderLocked(locked)).toBe(true);
    expect(verifySignedChangeOrder(locked, photos, fakeHash)).toBe(true);
  });

  it('rejects edits after the customer signs', () => {
    const signed = signChangeOrder(
      draft,
      photos,
      {
        customerName: 'Alex Chen',
        signatureSvg: '<svg id="sig" />',
        signedAtUtc: '2026-12-23T15:04:05.000Z',
        signedAtLocal: 'Dec 23, 2026, 10:04:05 a.m. EST',
      },
      'hash',
    );

    expect(() => applyChangeOrderPatch(signed, { priceDeltaCents: 1 }, '2026-12-23T16:00:00.000Z')).toThrow(
      ChangeOrderLockedError,
    );
    expect(() =>
      signChangeOrder(
        signed,
        photos,
        {
          customerName: 'Someone Else',
          signatureSvg: '<svg />',
          signedAtUtc: '2026-12-23T16:00:00.000Z',
          signedAtLocal: 'later',
        },
        'hash2',
      ),
    ).toThrow(ChangeOrderLockedError);
  });

  it('detects tampering with a locked record', () => {
    const signed = signChangeOrder(
      draft,
      photos,
      {
        customerName: 'Alex Chen',
        signatureSvg: '<svg id="sig" />',
        signedAtUtc: '2026-12-23T15:04:05.000Z',
        signedAtLocal: 'Dec 23, 2026, 10:04:05 a.m. EST',
      },
      'pending',
    );
    const locked = { ...signed, contentHash: fakeHash(canonicalChangeOrderPayload(signed, photos)) };
    const tampered = { ...locked, priceDeltaCents: 1 };
    expect(verifySignedChangeOrder(tampered, photos, fakeHash)).toBe(false);
  });
});
