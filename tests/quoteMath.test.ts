import { describe, expect, it } from 'vitest';

import { applyHst, formatCad, hstCents, lineTotalCents } from '../src/domain/money';
import { quoteTotals, runningTotals } from '../src/domain/quoteMath';
import type { ChangeOrder } from '../src/domain/types';

function order(partial: Partial<ChangeOrder> & Pick<ChangeOrder, 'id' | 'priceDeltaCents' | 'status' | 'locked'>): ChangeOrder {
  return {
    jobId: 'job-1',
    title: 'Extra',
    description: '',
    customerName: partial.status === 'signed' ? 'Pat' : null,
    signatureSvg: partial.status === 'signed' ? '<svg />' : null,
    signedAtUtc: partial.status === 'signed' ? '2026-12-23T12:00:00.000Z' : null,
    signedAtLocal: partial.status === 'signed' ? 'Dec 23, 2026' : null,
    contentHash: partial.status === 'signed' ? 'abc' : null,
    createdAt: '2026-12-23T11:00:00.000Z',
    updatedAt: '2026-12-23T11:00:00.000Z',
    ...partial,
  };
}

describe('quote and change-order math', () => {
  it('calculates line totals in cents', () => {
    expect(lineTotalCents(2.5, 18500)).toBe(46250);
  });

  it('applies optional 13% Ontario HST with half-away rounding', () => {
    expect(hstCents(10000, true)).toBe(1300);
    expect(hstCents(10000, false)).toBe(0);
    expect(hstCents(1, true)).toBe(0);
    expect(hstCents(4, true)).toBe(1);
    expect(applyHst(25000, true)).toEqual({
      subtotalCents: 25000,
      hstCents: 3250,
      totalCents: 28250,
    });
  });

  it('builds a quote total from saved and custom lines', () => {
    const totals = quoteTotals(
      [
        { quantity: 2, unitPriceCents: 9500 },
        { quantity: 10, unitPriceCents: 650 },
      ],
      true,
    );
    expect(totals.subtotalCents).toBe(25500);
    expect(totals.hstCents).toBe(3315);
    expect(totals.totalCents).toBe(28815);
  });

  it('adds only signed change orders to the live running total', () => {
    const lines = [{ quantity: 1, unitPriceCents: 100000 }];
    const totals = runningTotals(lines, true, [
      order({ id: 'draft', priceDeltaCents: 50000, status: 'draft', locked: false }),
      order({ id: 'signed-extra', priceDeltaCents: 20000, status: 'signed', locked: true }),
      order({ id: 'signed-credit', priceDeltaCents: -5000, status: 'signed', locked: true }),
    ]);

    expect(totals.quote.totalCents).toBe(113000);
    expect(totals.signedChangeSubtotalCents).toBe(15000);
    expect(totals.signedChangeHstCents).toBe(1950);
    expect(totals.runningSubtotalCents).toBe(115000);
    expect(totals.runningHstCents).toBe(14950);
    expect(totals.runningTotalCents).toBe(129950);
  });

  it('formats Canadian dollars with the C$ prefix', () => {
    expect(formatCad(129950)).toBe('C$1,299.50');
    expect(formatCad(-500)).toBe('-C$5.00');
  });
});
