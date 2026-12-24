import type { Quote, QuoteLineItem, SignatureCapture } from './types';

export class QuoteLockedError extends Error {
  constructor(message = 'This quote is signed and locked.') {
    super(message);
    this.name = 'QuoteLockedError';
  }
}

export function isQuoteLocked(quote: Pick<Quote, 'status' | 'locked'> | null | undefined): boolean {
  return Boolean(quote && (quote.locked || quote.status === 'signed'));
}

export function canCreateChangeOrder(quote: Pick<Quote, 'status' | 'locked'> | null | undefined): boolean {
  return isQuoteLocked(quote);
}

export function assertQuoteMutable(quote: Pick<Quote, 'status' | 'locked'> | null | undefined): void {
  if (isQuoteLocked(quote)) {
    throw new QuoteLockedError();
  }
}

export function canonicalQuotePayload(
  quote: Pick<
    Quote,
    | 'id'
    | 'jobId'
    | 'hstEnabled'
    | 'notes'
    | 'customerName'
    | 'signatureSvg'
    | 'signedAtUtc'
    | 'signedAtLocal'
  >,
  lines: Pick<QuoteLineItem, 'name' | 'unit' | 'quantity' | 'unitPriceCents' | 'sortOrder'>[],
): string {
  const ordered = [...lines]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((line) => ({
      name: line.name,
      unit: line.unit,
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
      sortOrder: line.sortOrder,
    }));
  return JSON.stringify({
    id: quote.id,
    jobId: quote.jobId,
    hstEnabled: quote.hstEnabled,
    notes: quote.notes,
    customerName: quote.customerName,
    signatureSvg: quote.signatureSvg,
    signedAtUtc: quote.signedAtUtc,
    signedAtLocal: quote.signedAtLocal,
    lines: ordered,
  });
}

export function signQuote(quote: Quote, signature: SignatureCapture, contentHash: string): Quote {
  assertQuoteMutable(quote);
  const name = signature.customerName.trim();
  if (!name) {
    throw new Error('Customer name is required to sign a quote.');
  }
  if (!signature.signatureSvg.trim()) {
    throw new Error('A drawn signature is required.');
  }
  return {
    ...quote,
    status: 'signed',
    locked: true,
    customerName: name,
    signatureSvg: signature.signatureSvg,
    signedAtUtc: signature.signedAtUtc,
    signedAtLocal: signature.signedAtLocal,
    contentHash,
    updatedAt: signature.signedAtUtc,
  };
}

export function verifySignedQuote(
  quote: Quote,
  lines: Pick<QuoteLineItem, 'name' | 'unit' | 'quantity' | 'unitPriceCents' | 'sortOrder'>[],
  hashFn: (payload: string) => string,
): boolean {
  if (!isQuoteLocked(quote) || !quote.contentHash) {
    return false;
  }
  return hashFn(canonicalQuotePayload(quote, lines)) === quote.contentHash;
}
