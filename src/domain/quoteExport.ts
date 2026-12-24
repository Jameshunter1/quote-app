import { formatCad, lineTotalCents } from './money';
import { quoteTotals, runningTotals } from './quoteMath';
import type { AppSettings, ChangeOrder, Job, JobPhoto, Quote, QuoteLineItem } from './types';

export interface QuoteExportInput {
  job: Job;
  quote: Quote;
  lines: QuoteLineItem[];
  photos: JobPhoto[];
  settings: AppSettings;
  changeOrders: ChangeOrder[];
}

export interface ChangeOrderExportInput {
  job: Job;
  quote: Quote | null;
  lines: QuoteLineItem[];
  order: ChangeOrder;
  settings: AppSettings;
  changeOrders: ChangeOrder[];
}

export function quoteNumber(quote: Quote): string {
  return `Q-${quote.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

export function formatQuoteDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'America/Toronto',
  });
}

export function exportFilename(clientName: string, kind: string, extension: string): string {
  const slug =
    clientName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'job';
  return `${slug}-${kind}.${extension}`;
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function buildQuoteCsv(input: QuoteExportInput): string {
  const totals = quoteTotals(input.lines, input.quote.hstEnabled);
  const header = [
    'quote_number',
    'quote_date',
    'client',
    'site',
    'item',
    'quantity',
    'unit',
    'unit_price_cad',
    'line_total_cad',
    'subtotal_cad',
    'hst_cad',
    'total_cad',
    'hst_enabled',
    'notes',
  ];
  const rows = input.lines.map((line) =>
    [
      quoteNumber(input.quote),
      formatQuoteDate(input.quote.updatedAt),
      input.job.clientName,
      input.job.siteAddress,
      line.name,
      line.quantity,
      line.unit,
      (line.unitPriceCents / 100).toFixed(2),
      (lineTotalCents(line.quantity, line.unitPriceCents) / 100).toFixed(2),
      (totals.subtotalCents / 100).toFixed(2),
      (totals.hstCents / 100).toFixed(2),
      (totals.totalCents / 100).toFixed(2),
      input.quote.hstEnabled ? 'yes' : 'no',
      input.quote.notes,
    ]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function buildQuoteJson(input: QuoteExportInput): string {
  const totals = quoteTotals(input.lines, input.quote.hstEnabled);
  const running = runningTotals(input.lines, input.quote.hstEnabled, input.changeOrders);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      currency: 'CAD',
      quoteNumber: quoteNumber(input.quote),
      company: input.settings,
      job: input.job,
      quote: input.quote,
      lines: input.lines.map((line) => ({
        ...line,
        lineTotalCents: lineTotalCents(line.quantity, line.unitPriceCents),
      })),
      photos: input.photos.map((photo) => ({
        id: photo.id,
        caption: photo.caption,
        localUri: photo.localUri,
      })),
      changeOrders: input.changeOrders,
      totals,
      runningTotals: running,
    },
    null,
    2,
  );
}

export function buildQuoteTextSummary(input: QuoteExportInput): string {
  const totals = quoteTotals(input.lines, input.quote.hstEnabled);
  const lines = input.lines
    .map(
      (line) =>
        `• ${line.name}: ${line.quantity} ${line.unit} × ${formatCad(line.unitPriceCents)} = ${formatCad(
          lineTotalCents(line.quantity, line.unitPriceCents),
        )}`,
    )
    .join('\n');
  return [
    `${input.settings.companyName || 'SiteProof'} quote ${quoteNumber(input.quote)}`,
    formatQuoteDate(input.quote.updatedAt),
    `Client: ${input.job.clientName}`,
    input.job.siteAddress ? `Site: ${input.job.siteAddress}` : null,
    input.job.clientPhone ? `Phone: ${input.job.clientPhone}` : null,
    '',
    lines || 'No line items',
    '',
    `Subtotal: ${formatCad(totals.subtotalCents)}`,
    input.quote.hstEnabled ? `HST (13%): ${formatCad(totals.hstCents)}` : 'HST: not applied',
    `Total: ${formatCad(totals.totalCents)}`,
    input.quote.notes ? `Notes: ${input.quote.notes}` : null,
    input.quote.status === 'signed'
      ? `Signed by ${input.quote.customerName ?? 'customer'} · ${input.quote.signedAtLocal ?? ''}`
      : 'Quote not signed yet',
  ]
    .filter((line) => line !== null)
    .join('\n');
}

export function buildChangeOrderTextSummary(input: ChangeOrderExportInput): string {
  const hstEnabled = input.quote?.hstEnabled ?? input.job.hstEnabled;
  const running = runningTotals(input.lines, hstEnabled, input.changeOrders);
  return [
    `${input.settings.companyName || 'SiteProof'} change order`,
    `Client: ${input.job.clientName}`,
    input.job.siteAddress ? `Site: ${input.job.siteAddress}` : null,
    `Change: ${input.order.title}`,
    input.order.description || null,
    `Price difference before HST: ${formatCad(input.order.priceDeltaCents)}`,
    hstEnabled ? 'HST: 13% applied on the running total' : 'HST: not applied',
    `Status: ${input.order.status === 'signed' ? 'Signed and locked' : 'Draft'}`,
    input.order.customerName ? `Customer: ${input.order.customerName}` : null,
    `Running total: ${formatCad(running.runningTotalCents)}`,
  ]
    .filter((line) => line !== null)
    .join('\n');
}

export function buildChangeOrderJson(input: ChangeOrderExportInput): string {
  const hstEnabled = input.quote?.hstEnabled ?? input.job.hstEnabled;
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      currency: 'CAD',
      company: input.settings,
      job: input.job,
      quote: input.quote,
      changeOrder: input.order,
      runningTotals: runningTotals(input.lines, hstEnabled, input.changeOrders),
    },
    null,
    2,
  );
}
