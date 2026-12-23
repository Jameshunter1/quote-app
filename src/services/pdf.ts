import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { formatCad, lineTotalCents } from '@/domain/money';
import { quoteTotals, runningTotals } from '@/domain/quoteMath';
import type {
  AppSettings,
  ChangeOrder,
  ChangeOrderPhoto,
  Job,
  JobPhoto,
  Quote,
  QuoteLineItem,
} from '@/domain/types';
import { guessImageMime, readFileBase64 } from './photos';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function imageTag(uri: string, alt: string): Promise<string> {
  const base64 = await readFileBase64(uri);
  if (!base64) {
    return `<p class="muted">${escapeHtml(alt)} (photo stored on device)</p>`;
  }
  return `<img src="data:${guessImageMime(uri)};base64,${base64}" alt="${escapeHtml(alt)}" />`;
}

function signatureBlock(order: ChangeOrder): string {
  if (!order.signatureSvg) {
    return '';
  }
  const svg = order.signatureSvg.startsWith('<svg')
    ? order.signatureSvg
    : `<svg xmlns="http://www.w3.org/2000/svg">${order.signatureSvg}</svg>`;
  return `
    <div class="sign">
      <h3>Customer signature</h3>
      <div class="sig">${svg}</div>
      <p><strong>${escapeHtml(order.customerName ?? '')}</strong></p>
      <p>Signed (local): ${escapeHtml(order.signedAtLocal ?? '')}</p>
      <p>Signed (UTC): ${escapeHtml(order.signedAtUtc ?? '')}</p>
      <p class="hash">Record hash: ${escapeHtml(order.contentHash ?? '')}</p>
    </div>
  `;
}

const STYLES = `
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111; padding: 24px; }
  h1 { font-size: 24px; margin-bottom: 4px; }
  h2 { font-size: 18px; margin-top: 24px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { border-bottom: 1px solid #ccc; text-align: left; padding: 8px 4px; font-size: 13px; }
  td.num, th.num { text-align: right; }
  img { max-width: 240px; max-height: 180px; margin: 6px; border: 1px solid #ddd; }
  .muted { color: #555; }
  .total { font-size: 18px; font-weight: 700; margin-top: 12px; }
  .sig svg { width: 320px; height: 140px; border: 1px solid #111; background: #fff; }
  .hash { font-size: 11px; word-break: break-all; }
`;

function jobHeader(job: Job, settings: AppSettings, title: string): string {
  return `
    <h1>${escapeHtml(settings.companyName || 'SiteProof')}</h1>
    <p class="muted">${escapeHtml(title)}</p>
    <p><strong>Client:</strong> ${escapeHtml(job.clientName)}</p>
    <p><strong>Phone:</strong> ${escapeHtml(job.clientPhone || '—')} &nbsp; <strong>Email:</strong> ${escapeHtml(job.clientEmail || '—')}</p>
    <p><strong>Site:</strong> ${escapeHtml(job.siteAddress || '—')}</p>
    ${job.notes ? `<p><strong>Job notes:</strong> ${escapeHtml(job.notes)}</p>` : ''}
  `;
}

export async function buildQuoteHtml(input: {
  job: Job;
  quote: Quote;
  lines: QuoteLineItem[];
  photos: JobPhoto[];
  settings: AppSettings;
  changeOrders: ChangeOrder[];
}): Promise<string> {
  const totals = quoteTotals(input.lines, input.quote.hstEnabled);
  const running = runningTotals(input.lines, input.quote.hstEnabled, input.changeOrders);
  const rows = input.lines
    .map(
      (line) => `
      <tr>
        <td>${escapeHtml(line.name)}</td>
        <td class="num">${line.quantity} ${escapeHtml(line.unit)}</td>
        <td class="num">${formatCad(line.unitPriceCents)}</td>
        <td class="num">${formatCad(lineTotalCents(line.quantity, line.unitPriceCents))}</td>
      </tr>`,
    )
    .join('');
  const photos = (
    await Promise.all(input.photos.map((photo) => imageTag(photo.localUri, photo.caption || 'Job photo')))
  ).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>${STYLES}</style></head><body>
    ${jobHeader(input.job, input.settings, 'Quote record')}
    <h2>Line items</h2>
    <table>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4">No line items</td></tr>'}</tbody>
    </table>
    <p>Subtotal: ${formatCad(totals.subtotalCents)}</p>
    <p>HST (13%): ${input.quote.hstEnabled ? formatCad(totals.hstCents) : 'Not applied'}</p>
    <p class="total">Quote total: ${formatCad(totals.totalCents)}</p>
    <p>Running job total including signed changes: ${formatCad(running.runningTotalCents)}</p>
    ${input.quote.notes ? `<p><strong>Quote notes:</strong> ${escapeHtml(input.quote.notes)}</p>` : ''}
    <h2>Job photos</h2>
    ${photos || '<p class="muted">No photos attached.</p>'}
  </body></html>`;
}

export async function buildChangeOrderHtml(input: {
  job: Job;
  quote: Quote | null;
  lines: QuoteLineItem[];
  order: ChangeOrder;
  photos: ChangeOrderPhoto[];
  settings: AppSettings;
  changeOrders: ChangeOrder[];
}): Promise<string> {
  const hstEnabled = input.quote?.hstEnabled ?? input.job.hstEnabled;
  const running = runningTotals(input.lines, hstEnabled, input.changeOrders);
  const photos = (
    await Promise.all(input.photos.map((photo) => imageTag(photo.localUri, 'Change order photo')))
  ).join('');
  const deltaLabel = input.order.priceDeltaCents >= 0 ? 'Extra' : 'Credit';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>${STYLES}</style></head><body>
    ${jobHeader(input.job, input.settings, input.order.status === 'signed' ? 'Signed change order' : 'Draft change order')}
    <h2>${escapeHtml(input.order.title)}</h2>
    <p>${escapeHtml(input.order.description || 'No description')}</p>
    <p><strong>${deltaLabel}:</strong> ${formatCad(input.order.priceDeltaCents)} before HST</p>
    <p>HST: ${hstEnabled ? '13% applied on the running total' : 'Not applied'}</p>
    <p>Status: ${input.order.status === 'signed' ? 'Approved and locked' : 'Draft — not yet signed'}</p>
    <p class="total">Updated running total: ${formatCad(running.runningTotalCents)}</p>
    <h2>Photo proof</h2>
    ${photos || '<p class="muted">No photos attached.</p>'}
    ${signatureBlock(input.order)}
  </body></html>`;
}

export async function sharePdf(html: string, filename: string): Promise<void> {
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const printed = await Print.printToFileAsync({ html });
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(printed.uri, {
    mimeType: 'application/pdf',
    dialogTitle: filename,
    UTI: 'com.adobe.pdf',
  });
}
