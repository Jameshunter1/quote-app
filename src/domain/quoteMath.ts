import { applyHst, lineTotalCents } from './money';
import type { ChangeOrder, QuoteLineItem, QuoteTotals, RunningTotals } from './types';

export function quoteSubtotalCents(lines: Pick<QuoteLineItem, 'quantity' | 'unitPriceCents'>[]): number {
  return lines.reduce((sum, line) => sum + lineTotalCents(line.quantity, line.unitPriceCents), 0);
}

export function quoteTotals(
  lines: Pick<QuoteLineItem, 'quantity' | 'unitPriceCents'>[],
  hstEnabled: boolean,
): QuoteTotals {
  return applyHst(quoteSubtotalCents(lines), hstEnabled);
}

export function signedChangeOrders(orders: ChangeOrder[]): ChangeOrder[] {
  return orders.filter((order) => order.status === 'signed' && order.locked);
}

export function signedChangeSubtotalCents(orders: ChangeOrder[]): number {
  return signedChangeOrders(orders).reduce((sum, order) => sum + order.priceDeltaCents, 0);
}

export function runningTotals(
  lines: Pick<QuoteLineItem, 'quantity' | 'unitPriceCents'>[],
  hstEnabled: boolean,
  orders: ChangeOrder[],
): RunningTotals {
  const quote = quoteTotals(lines, hstEnabled);
  const changeSubtotal = signedChangeSubtotalCents(orders);
  const change = applyHst(changeSubtotal, hstEnabled);
  const running = applyHst(quote.subtotalCents + changeSubtotal, hstEnabled);
  return {
    quote,
    signedChangeSubtotalCents: change.subtotalCents,
    signedChangeHstCents: change.hstCents,
    signedChangeTotalCents: change.totalCents,
    runningSubtotalCents: running.subtotalCents,
    runningHstCents: running.hstCents,
    runningTotalCents: running.totalCents,
  };
}
