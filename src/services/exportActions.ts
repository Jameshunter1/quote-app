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
      hint: 'Print-ready quote saved to this device',
      icon: 'download-outline',
      priority: true,
      run: async () => (await savePdf(await buildQuoteHtml(input), pdfName)).message,
    },
    {
      id: 'share-pdf',
      label: 'Share PDF',
      hint: 'Send via email, SMS, or Files',
      icon: 'share-outline',
      priority: true,
      run: async () => (await sharePdf(await buildQuoteHtml(input), pdfName)).message,
    },
    {
      id: 'csv',
      label: 'Export CSV',
      hint: 'Line items for spreadsheets',
      icon: 'grid-outline',
      run: async () =>
        (await saveTextFile(buildQuoteCsv(input), exportFilename(input.job.clientName, 'quote', 'csv'), 'text/csv'))
          .message,
    },
    {
      id: 'json',
      label: 'Export JSON',
      hint: 'Full structured backup',
      icon: 'code-slash-outline',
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
      hint: 'Ready to paste into a text',
      icon: 'copy-outline',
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
      hint: 'Print-ready change order saved to this device',
      icon: 'download-outline',
      priority: true,
      run: async () => (await savePdf(await buildChangeOrderHtml(input), pdfName)).message,
    },
    {
      id: 'share-pdf',
      label: 'Share PDF',
      hint: 'Send via email, SMS, or Files',
      icon: 'share-outline',
      priority: true,
      run: async () => (await sharePdf(await buildChangeOrderHtml(input), pdfName)).message,
    },
    {
      id: 'json',
      label: 'Export JSON',
      hint: 'Full structured backup',
      icon: 'code-slash-outline',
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
      hint: 'Ready to paste into a text',
      icon: 'copy-outline',
      run: async () => (await copyText(buildChangeOrderTextSummary(input))).message,
    },
  ];
}
