import { applyHst, formatCad, lineTotalCents } from './money';
import { quoteTotals, runningTotals } from './quoteMath';
import { formatQuoteDate, quoteNumber } from './quoteExport';
import type { AppSettings, ChangeOrder, Job, Quote, QuoteLineItem } from './types';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const STYLES = `
  @page { margin: 28px; }
  body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; color: #0B1F3A; margin: 0; padding: 28px; background: #fff; font-variant-numeric: tabular-nums; }
  .banner { background: #1E3A8A; color: #fff; border-radius: 12px; padding: 20px 22px; border-left: 6px solid #60A5FA; }
  .banner h1 { margin: 0 0 4px; font-size: 26px; }
  .banner p { margin: 0; color: #DBEAFE; }
  .meta { display: flex; justify-content: space-between; gap: 16px; margin-top: 18px; }
  .card { border: 1px solid #5F7C9A; border-radius: 12px; padding: 16px; flex: 1; background: #F7FBFF; }
  h2 { font-size: 13px; margin: 24px 0 8px; letter-spacing: 0.08em; text-transform: uppercase; color: #1E40AF; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border-bottom: 1px solid #5F7C9A; text-align: left; padding: 10px 6px; font-size: 13px; }
  th { color: #1E3A5F; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; background: #EFF6FF; }
  tbody tr:nth-child(even) { background: #F7FBFF; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  img { max-width: 220px; max-height: 160px; margin: 6px; border-radius: 8px; border: 1px solid #5F7C9A; }
  .muted { color: #1E3A5F; }
  .totals { margin-top: 16px; width: 300px; margin-left: auto; background: #EFF6FF; border: 1px solid #5F7C9A; border-radius: 12px; padding: 12px 16px; }
  .totals p { display: flex; justify-content: space-between; margin: 6px 0; }
  .grand { font-size: 20px; font-weight: 800; color: #0B1F3A; border-top: 2px solid #1E3A8A; padding-top: 8px; }
  .sig svg { width: 320px; height: 140px; border: 1px solid #5F7C9A; background: #fff; border-radius: 8px; }
  .hash { font-size: 11px; word-break: break-all; color: #1E3A5F; }
  .status { display: inline-block; margin-top: 8px; padding: 4px 10px; border-radius: 999px; background: #DBEAFE; color: #1E40AF; font-weight: 800; font-size: 12px; }
`;

function contractorBlock(settings: AppSettings): string {
  return `
    <div class="card">
      <strong>${escapeHtml(settings.companyName || 'SiteProof')}</strong>
      <p class="muted">${escapeHtml(settings.contractorName || 'Contractor')}</p>
      <p class="muted">${escapeHtml(settings.contractorPhone || 'No phone on file')}</p>
    </div>
  `;
}

function clientBlock(job: Job): string {
  return `
    <div class="card">
      <strong>${escapeHtml(job.clientName)}</strong>
      <p class="muted">${escapeHtml(job.siteAddress || 'No site address')}</p>
      <p class="muted">${escapeHtml(job.clientPhone || 'No phone')} · ${escapeHtml(job.clientEmail || 'No email')}</p>
      ${job.notes ? `<p>${escapeHtml(job.notes)}</p>` : ''}
    </div>
  `;
}

export function renderQuoteHtml(input: {
  job: Job;
  quote: Quote;
  lines: QuoteLineItem[];
  settings: AppSettings;
  changeOrders: ChangeOrder[];
  photoHtml: string;
  signatureHtml?: string;
}): string {
  const totals = quoteTotals(input.lines, input.quote.hstEnabled);
  const running = runningTotals(input.lines, input.quote.hstEnabled, input.changeOrders);
  const rows = input.lines
    .map(
      (line) => `
      <tr>
        <td>${escapeHtml(line.name)}</td>
        <td class="num">${line.quantity}</td>
        <td>${escapeHtml(line.unit)}</td>
        <td class="num">${formatCad(line.unitPriceCents)}</td>
        <td class="num">${formatCad(lineTotalCents(line.quantity, line.unitPriceCents))}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>${STYLES}</style></head><body>
    <div class="banner">
      <h1>Quote ${escapeHtml(quoteNumber(input.quote))}</h1>
      <p>${escapeHtml(formatQuoteDate(input.quote.updatedAt))} · ${escapeHtml(input.settings.companyName || 'SiteProof')}</p>
      ${input.quote.status === 'signed' ? '<p class="status">Approved and locked</p>' : ''}
    </div>
    <div class="meta">
      ${contractorBlock(input.settings)}
      ${clientBlock(input.job)}
    </div>
    <h2>Line items</h2>
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th class="num">Qty</th>
          <th>Unit</th>
          <th class="num">Unit price</th>
          <th class="num">Line total</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="5">No line items</td></tr>'}</tbody>
    </table>
    <div class="totals">
      <p><span>Subtotal</span><span>${formatCad(totals.subtotalCents)}</span></p>
      <p><span>HST (13%)</span><span>${input.quote.hstEnabled ? formatCad(totals.hstCents) : 'Not applied'}</span></p>
      <p class="grand"><span>Total</span><span>${formatCad(totals.totalCents)}</span></p>
    </div>
    ${
      input.changeOrders.some((order) => order.status === 'signed')
        ? `<p class="muted">Running job total including signed changes: ${formatCad(running.runningTotalCents)}</p>`
        : ''
    }
    ${input.quote.notes ? `<h2>Notes</h2><p>${escapeHtml(input.quote.notes)}</p>` : ''}
    <h2>Job photos</h2>
    ${input.photoHtml || '<p class="muted">No photos attached.</p>'}
    ${input.signatureHtml ?? ''}
  </body></html>`;
}

export function renderChangeOrderHtml(input: {
  job: Job;
  quote: Quote | null;
  lines: QuoteLineItem[];
  order: ChangeOrder;
  settings: AppSettings;
  changeOrders: ChangeOrder[];
  photoHtml: string;
  signatureHtml: string;
}): string {
  const hstEnabled = input.quote?.hstEnabled ?? input.job.hstEnabled;
  const running = runningTotals(input.lines, hstEnabled, input.changeOrders);
  const change = applyHst(input.order.priceDeltaCents, hstEnabled);
  const deltaLabel = input.order.priceDeltaCents >= 0 ? 'Extra' : 'Credit';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>${STYLES}</style></head><body>
    <div class="banner">
      <h1>${input.order.status === 'signed' ? 'Signed change order' : 'Draft change order'}</h1>
      <p>${escapeHtml(input.settings.companyName || 'SiteProof')} · ${escapeHtml(input.job.clientName)}</p>
    </div>
    <div class="meta">
      ${contractorBlock(input.settings)}
      ${clientBlock(input.job)}
    </div>
    <h2>${escapeHtml(input.order.title)}</h2>
    <p>${escapeHtml(input.order.description || 'No description')}</p>
    <p><strong>${deltaLabel}:</strong> ${formatCad(input.order.priceDeltaCents)} before HST</p>
    <p>HST: ${hstEnabled ? formatCad(change.hstCents) : 'Not applied'}</p>
    <p><strong>Change total:</strong> ${formatCad(change.totalCents)}</p>
    <p class="status">${input.order.status === 'signed' ? 'Approved and locked' : 'Draft — not yet signed'}</p>
    <p class="grand">Updated running total: ${formatCad(running.runningTotalCents)}</p>
    <h2>Photo proof</h2>
    ${input.photoHtml || '<p class="muted">No photos attached.</p>'}
    ${input.signatureHtml}
  </body></html>`;
}
