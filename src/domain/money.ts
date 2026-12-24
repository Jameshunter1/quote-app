import { CURRENCY_PREFIX, HST_PERCENT } from './types';

/** Round half away from zero so tax credits and extras use the same rule. */
export function roundHalfAwayFromZero(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Cannot round a non-finite number');
  }
  const sign = value < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(value));
}

export function dollarsToCents(dollars: number): number {
  return roundHalfAwayFromZero(dollars * 100);
}

export function centsToDollars(cents: number): number {
  return cents / 100;
}

export function parseMoneyInput(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.\-]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') {
    return null;
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value)) {
    return null;
  }
  return dollarsToCents(value);
}

export function parseQuantityInput(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.\-]/g, '').trim();
  if (!cleaned) {
    return null;
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value)) {
    return null;
  }
  return value;
}

export function formatMoneyInput(raw: string): string {
  const cents = parseMoneyInput(raw);
  if (cents === null) {
    return raw;
  }
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${(absolute % 100).toString().padStart(2, '0')}`;
}

export function formatCad(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const dollars = Math.floor(absolute / 100);
  const remainder = absolute % 100;
  const grouped = dollars.toLocaleString('en-CA');
  return `${sign}${CURRENCY_PREFIX}${grouped}.${remainder.toString().padStart(2, '0')}`;
}

export function lineTotalCents(quantity: number, unitPriceCents: number): number {
  return roundHalfAwayFromZero(quantity * unitPriceCents);
}

export function hstCents(subtotalCents: number, enabled: boolean): number {
  if (!enabled) {
    return 0;
  }
  return roundHalfAwayFromZero((subtotalCents * HST_PERCENT) / 100);
}

export function applyHst(subtotalCents: number, enabled: boolean): {
  subtotalCents: number;
  hstCents: number;
  totalCents: number;
} {
  const tax = hstCents(subtotalCents, enabled);
  return {
    subtotalCents,
    hstCents: tax,
    totalCents: subtotalCents + tax,
  };
}
