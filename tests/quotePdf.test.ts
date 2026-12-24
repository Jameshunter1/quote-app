import { describe, expect, it } from 'vitest';

import { renderChangeOrderHtml, renderQuoteHtml } from '../src/domain/quotePdf';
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
    priceItemId: null,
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

describe('quote PDF HTML', () => {
  it('includes contractor, client, itemized lines, HST, and photos', () => {
    const html = renderQuoteHtml({
      job,
      quote,
      lines,
      settings,
      changeOrders: [],
      photoHtml: '<img alt="Job photo" />',
    });
    expect(html).toContain('Quote Q-ABCD1234');
    expect(html).toContain('SiteProof Contracting');
    expect(html).toContain('Maya Chen');
    expect(html).toContain('18 Queen St E, Toronto');
    expect(html).toContain('Pot light install');
    expect(html).toContain('C$165.00');
    expect(html).toContain('C$42.90');
    expect(html).toContain('C$372.90');
    expect(html).toContain('Includes patching');
    expect(html).toContain('Job photo');
    expect(html).toContain('tabular-nums');
    expect(html).toContain('class="totals"');
    expect(html).toContain('background: #1E3A8A');
  });

  it('includes the customer signature on a signed quote', () => {
    const html = renderQuoteHtml({
      job,
      quote: {
        ...quote,
        status: 'signed',
        locked: true,
        customerName: 'Maya Chen',
        signatureSvg: '<svg />',
        signedAtUtc: '2026-12-23T17:00:00.000Z',
        signedAtLocal: 'Dec 23, 2026',
        contentHash: 'abc',
      },
      lines,
      settings,
      changeOrders: [],
      photoHtml: '',
      signatureHtml: '<p>Customer signature</p>',
    });
    expect(html).toContain('Approved and locked');
    expect(html).toContain('Customer signature');
  });

  it('omits HST when the quote has tax turned off', () => {
    const html = renderQuoteHtml({
      job,
      quote: { ...quote, hstEnabled: false },
      lines,
      settings,
      changeOrders: [],
      photoHtml: '',
    });
    expect(html).toContain('Not applied');
    expect(html).toContain('C$330.00');
  });

  it('renders a signed change-order record', () => {
    const order: ChangeOrder = {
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
    const html = renderChangeOrderHtml({
      job,
      quote,
      lines,
      order,
      settings,
      changeOrders: [order],
      photoHtml: '',
      signatureHtml: '<p>Customer signature</p>',
    });
    expect(html).toContain('Signed change order');
    expect(html).toContain('Extra pot light');
    expect(html).toContain('Approved and locked');
    expect(html).toContain('Customer signature');
    expect(html).toContain('C$186.45');
  });
});
