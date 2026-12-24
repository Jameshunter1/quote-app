import { describe, expect, it } from 'vitest';

import {
  QuoteLockedError,
  canCreateChangeOrder,
  canonicalQuotePayload,
  isQuoteLocked,
  signQuote,
  verifySignedQuote,
} from '../src/domain/quoteSign';
import type { Quote, QuoteLineItem } from '../src/domain/types';

const draft: Quote = {
  id: 'quote-1',
  jobId: 'job-1',
  hstEnabled: true,
  notes: 'Kitchen pot lights',
  status: 'draft',
  locked: false,
  customerName: null,
  signatureSvg: null,
  signedAtUtc: null,
  signedAtLocal: null,
  contentHash: null,
  createdAt: '2026-12-23T15:10:00.000Z',
  updatedAt: '2026-12-23T16:00:00.000Z',
};

const lines: QuoteLineItem[] = [
  {
    id: 'line-1',
    quoteId: draft.id,
    priceItemId: null,
    name: 'Pot light install',
    unit: 'each',
    quantity: 2,
    unitPriceCents: 16500,
    sortOrder: 0,
  },
];

function fakeHash(payload: string): string {
  return `hash:${payload.length}`;
}

describe('signed quote immutability', () => {
  it('locks a signed quote and stores proof fields', () => {
    const signed = signQuote(
      draft,
      {
        customerName: 'Maya Chen',
        signatureSvg: '<svg />',
        signedAtUtc: '2026-12-23T17:00:00.000Z',
        signedAtLocal: 'Dec 23, 2026',
      },
      'pending',
    );
    const hash = fakeHash(canonicalQuotePayload(signed, lines));
    const locked = { ...signed, contentHash: hash };
    expect(isQuoteLocked(locked)).toBe(true);
    expect(locked.customerName).toBe('Maya Chen');
    expect(verifySignedQuote(locked, lines, fakeHash)).toBe(true);
  });

  it('refuses to sign a quote twice', () => {
    const signed = signQuote(
      draft,
      {
        customerName: 'Maya Chen',
        signatureSvg: '<svg />',
        signedAtUtc: '2026-12-23T17:00:00.000Z',
        signedAtLocal: 'Dec 23, 2026',
      },
      'abc',
    );
    expect(() =>
      signQuote(
        signed,
        {
          customerName: 'Maya Chen',
          signatureSvg: '<svg />',
          signedAtUtc: '2026-12-23T18:00:00.000Z',
          signedAtLocal: 'Dec 23, 2026',
        },
        'def',
      ),
    ).toThrow(QuoteLockedError);
  });

  it('allows change orders only after the quote is signed', () => {
    expect(canCreateChangeOrder(null)).toBe(false);
    expect(canCreateChangeOrder(draft)).toBe(false);
    expect(
      canCreateChangeOrder({
        ...draft,
        status: 'signed',
        locked: true,
      }),
    ).toBe(true);
  });
});
