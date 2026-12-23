import {
  buildChangeOrderJson,
  buildChangeOrderTextSummary,
  buildQuoteCsv,
  buildQuoteJson,
  buildQuoteTextSummary,
  exportFilename,
  type ChangeOrderExportInput,
  type QuoteExportInput,
} from '@/domain/quoteExport';
import { buildChangeOrderHtml, buildQuoteHtml } from '@/services/pdf';
import { copyText, savePdf, saveTextFile, sharePdf } from '@/services/exportFiles';
import type { ChangeOrderPhoto } from '@/domain/types';
import type { ExportAction } from '@/components/ExportSheet';

export function quoteExportActions(input: QuoteExportInput): ExportAction[] {
  const pdfName = exportFilename(input.job.clientName, 'quote', 'pdf');
  return [
    {
      id: 'save-pdf',
      label: 'Save PDF',
      hint: 'Save a client-ready quote PDF on this device, or download it on web.',
      run: async () => (await savePdf(await buildQuoteHtml(input), pdfName)).message,
    },
    {
      id: 'share-pdf',
      label: 'Share PDF',
      hint: 'Open the share sheet for email, SMS, AirDrop, Drive, or another app.',
      run: async () => (await sharePdf(await buildQuoteHtml(input), pdfName)).message,
    },
    {
      id: 'csv',
      label: 'Export CSV',
      hint: 'Download line items and totals for a spreadsheet.',
      run: async () =>
        (await saveTextFile(buildQuoteCsv(input), exportFilename(input.job.clientName, 'quote', 'csv'), 'text/csv'))
          .message,
    },
    {
      id: 'json',
      label: 'Export JSON',
      hint: 'Download a full structured backup of this job and quote.',
      run: async () =>
        (
          await saveTextFile(
            buildQuoteJson(input),
            exportFilename(input.job.clientName, 'quote', 'json'),
            'application/json',
          )
        ).message,
    },
    {
      id: 'copy',
      label: 'Copy text summary',
      hint: 'Copy a clean quote summary for texting or email.',
      run: async () => (await copyText(buildQuoteTextSummary(input))).message,
    },
  ];
}

export function changeOrderExportActions(
  input: ChangeOrderExportInput & { photos: ChangeOrderPhoto[] },
): ExportAction[] {
  const pdfName = exportFilename(input.job.clientName, 'change-order', 'pdf');
  return [
    {
      id: 'save-pdf',
      label: 'Save PDF',
      hint: 'Save the change-order PDF on this device, or download it on web.',
      run: async () => (await savePdf(await buildChangeOrderHtml(input), pdfName)).message,
    },
    {
      id: 'share-pdf',
      label: 'Share PDF',
      hint: 'Share the change-order record through the system share sheet.',
      run: async () => (await sharePdf(await buildChangeOrderHtml(input), pdfName)).message,
    },
    {
      id: 'json',
      label: 'Export JSON',
      hint: 'Download a structured backup of this change order.',
      run: async () =>
        (
          await saveTextFile(
            buildChangeOrderJson(input),
            exportFilename(input.job.clientName, 'change-order', 'json'),
            'application/json',
          )
        ).message,
    },
    {
      id: 'copy',
      label: 'Copy text summary',
      hint: 'Copy a clean change-order summary for texting or email.',
      run: async () => (await copyText(buildChangeOrderTextSummary(input))).message,
    },
  ];
}
