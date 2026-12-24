import { describe, expect, it } from 'vitest';

import {
  buildChangeOrderTextSummary,
  buildQuoteCsv,
  buildQuoteJson,
  buildQuoteTextSummary,
  exportFilename,
  quoteNumber,
} from '../src/domain/quoteExport';
import type { AppSettings, ChangeOrder, Job, Quote, QuoteLineItem } from '../src/domain/types';

const job: Job = {
  id: 'job-1',
  clientName: 'Maya Chen',
  clientPhone: '416-555-0148',
  clientEmail: 'maya@example.com',
  siteAddress: '18 Queen St E, Toronto',
  notes: 'Kitchen pot lights',
  hstEnabled: true,
  createdAt: '2026-12-23T15:00:00.000Z',
  updatedAt: '2026-12-23T15:00:00.000Z',
};

const quote: Quote = {
  id: 'abcd1234-quote',
  jobId: job.id,
  hstEnabled: true,
  notes: 'Includes patching',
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
    quoteId: quote.id,
    priceItemId: 'price-1',
    name: 'Pot light install',
    unit: 'each',
    quantity: 2,
    unitPriceCents: 16500,
    sortOrder: 0,
  },
];

const settings: AppSettings = {
  companyName: 'SiteProof Contracting',
  contractorName: 'James',
  contractorPhone: '416-555-0100',
  defaultHstEnabled: true,
};

const signed: ChangeOrder = {
  id: 'co-1',
  jobId: job.id,
  title: 'Extra pot light',
  description: 'Hallway',
  priceDeltaCents: 16500,
  status: 'signed',
  locked: true,
  customerName: 'Maya Chen',
  signatureSvg: '<svg />',
  signedAtUtc: '2026-12-23T17:00:00.000Z',
  signedAtLocal: 'Dec 23, 2026',
  contentHash: 'abc',
  createdAt: '2026-12-23T16:30:00.000Z',
  updatedAt: '2026-12-23T17:00:00.000Z',
};

const input = {
  job,
  quote,
  lines,
  photos: [],
  settings,
  changeOrders: [signed],
};

describe('quote export formatters', () => {
  it('builds a stable quote number and filename', () => {
    expect(quoteNumber(quote)).toBe('Q-ABCD1234');
    expect(exportFilename('Maya Chen', 'quote', 'pdf')).toBe('maya-chen-quote.pdf');
  });

  it('exports CSV with line items, HST, and totals', () => {
    const csv = buildQuoteCsv(input);
    expect(csv.split('\n')[0]).toContain('quote_number,quote_date,client');
    expect(csv).toContain('Pot light install');
    expect(csv).toContain('330.00');
    expect(csv).toContain('42.90');
    expect(csv).toContain('372.90');
    expect(csv).toContain('yes');
  });

  it('exports JSON with structured quote totals', () => {
    const parsed = JSON.parse(buildQuoteJson(input)) as {
      quoteNumber: string;
      totals: { totalCents: number };
      lines: { lineTotalCents: number }[];
    };
    expect(parsed.quoteNumber).toBe('Q-ABCD1234');
    expect(parsed.totals.totalCents).toBe(37290);
    expect(parsed.lines[0]?.lineTotalCents).toBe(33000);
  });

  it('builds a text summary for messaging', () => {
    const text = buildQuoteTextSummary(input);
    expect(text).toContain('SiteProof Contracting quote Q-ABCD1234');
    expect(text).toContain('Pot light install: 2 each');
    expect(text).toContain('HST (13%): C$42.90');
    expect(text).toContain('Total: C$372.90');
  });

  it('builds a change-order text summary', () => {
    const text = buildChangeOrderTextSummary({
      job,
      quote,
      lines,
      order: signed,
      settings,
      changeOrders: [signed],
    });
    expect(text).toContain('Extra pot light');
    expect(text).toContain('Signed and locked');
    expect(text).toContain('C$165.00');
  });
});
