import type {
  AppSettings,
  ChangeOrder,
  ChangeOrderPhoto,
  Job,
  JobPhoto,
  Quote,
  QuoteLineItem,
} from '@/domain/types';
import { escapeHtml, renderChangeOrderHtml, renderQuoteHtml } from '@/domain/quotePdf';
import { guessImageMime, readFileBase64 } from './photos';

async function imageTag(uri: string, alt: string): Promise<string> {
  const base64 = await readFileBase64(uri);
  if (!base64) {
    return `<p class="muted">${escapeHtml(alt)} (photo stored on device)</p>`;
  }
  return `<img src="data:${guessImageMime(uri)};base64,${base64}" alt="${escapeHtml(alt)}" />`;
}

function signatureBlock(record: {
  signatureSvg: string | null;
  customerName: string | null;
  signedAtLocal: string | null;
  signedAtUtc: string | null;
  contentHash: string | null;
}): string {
  if (!record.signatureSvg) {
    return '';
  }
  const svg = record.signatureSvg.startsWith('<svg')
    ? record.signatureSvg
    : `<svg xmlns="http://www.w3.org/2000/svg">${record.signatureSvg}</svg>`;
  return `
    <div class="sign">
      <h2>Customer signature</h2>
      <div class="sig">${svg}</div>
      <p><strong>${escapeHtml(record.customerName ?? '')}</strong></p>
      <p>Signed (local): ${escapeHtml(record.signedAtLocal ?? '')}</p>
      <p>Signed (UTC): ${escapeHtml(record.signedAtUtc ?? '')}</p>
      <p class="hash">Record hash: ${escapeHtml(record.contentHash ?? '')}</p>
    </div>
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
  const photoHtml = (
    await Promise.all(input.photos.map((photo) => imageTag(photo.localUri, photo.caption || 'Job photo')))
  ).join('');
  return renderQuoteHtml({ ...input, photoHtml, signatureHtml: signatureBlock(input.quote) });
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
  const photoHtml = (
    await Promise.all(input.photos.map((photo) => imageTag(photo.localUri, 'Change order photo')))
  ).join('');
  return renderChangeOrderHtml({
    ...input,
    photoHtml,
    signatureHtml: signatureBlock(input.order),
  });
}
