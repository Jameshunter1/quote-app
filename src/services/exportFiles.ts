import * as Clipboard from 'expo-clipboard';
import { Directory, File as ExpoFile, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export interface SavedExport {
  filename: string;
  uri: string;
  message: string;
}

function downloadOnWeb(blob: Blob, filename: string): string {
  const uri = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = uri;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return uri;
}

async function htmlToPdfBlob(html: string): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-12000px';
  iframe.style.top = '0';
  iframe.style.width = '816px';
  iframe.style.height = '1056px';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) {
    iframe.remove();
    throw new Error('Could not prepare the PDF preview.');
  }
  doc.open();
  doc.write(html);
  doc.close();
  await new Promise((resolve) => setTimeout(resolve, 250));
  const images = Array.from(doc.images);
  await Promise.all(
    images.map(
      (image) =>
        image.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              image.onload = () => resolve(undefined);
              image.onerror = () => resolve(undefined);
            }),
    ),
  );
  const canvas = await html2canvas(doc.body, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    windowWidth: 816,
  });
  iframe.remove();

  const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  const image = canvas.toDataURL('image/jpeg', 0.92);
  let remaining = imgHeight;
  let offset = 0;
  pdf.addImage(image, 'JPEG', 0, offset, imgWidth, imgHeight);
  remaining -= pageHeight;
  while (remaining > 0) {
    offset -= pageHeight;
    pdf.addPage();
    pdf.addImage(image, 'JPEG', 0, offset, imgWidth, imgHeight);
    remaining -= pageHeight;
  }
  return pdf.output('blob');
}

async function persistNativeFile(sourceUri: string, filename: string): Promise<string> {
  const directory = new Directory(Paths.document, 'exports');
  if (!directory.exists) {
    directory.create();
  }
  const destination = new ExpoFile(directory, filename);
  if (destination.exists) {
    destination.delete();
  }
  await new ExpoFile(sourceUri).copy(destination);
  return destination.uri;
}

async function writeNativeText(filename: string, contents: string): Promise<string> {
  const directory = new Directory(Paths.document, 'exports');
  if (!directory.exists) {
    directory.create();
  }
  const destination = new ExpoFile(directory, filename);
  if (destination.exists) {
    destination.delete();
  }
  destination.create();
  await destination.write(contents);
  return destination.uri;
}

export async function savePdf(html: string, filename: string): Promise<SavedExport> {
  if (Platform.OS === 'web') {
    try {
      const blob = await htmlToPdfBlob(html);
      const uri = downloadOnWeb(blob, filename);
      return { filename, uri, message: `Downloaded ${filename}` };
    } catch {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(html);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
      } else {
        await Print.printAsync({ html });
      }
      return { filename, uri: '', message: `Use the print dialog to save ${filename}` };
    }
  }

  const printed = await Print.printToFileAsync({ html });
  const uri = await persistNativeFile(printed.uri, filename);
  return { filename, uri, message: `Saved ${filename} on this device` };
}

export async function sharePdf(html: string, filename: string): Promise<SavedExport> {
  if (Platform.OS === 'web') {
    const saved = await savePdf(html, filename);
    try {
      const response = await fetch(saved.uri);
      const blob = await response.blob();
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return { ...saved, message: `Shared ${filename}` };
      }
    } catch {
      // Fall through to the download confirmation.
    }
    return saved;
  }

  const saved = await savePdf(html, filename);
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    return saved;
  }
  await Sharing.shareAsync(saved.uri, {
    mimeType: 'application/pdf',
    dialogTitle: filename,
    UTI: 'com.adobe.pdf',
  });
  return { ...saved, message: `Shared ${filename}` };
}

export async function saveTextFile(
  contents: string,
  filename: string,
  mimeType: string,
): Promise<SavedExport> {
  if (Platform.OS === 'web') {
    const uri = downloadOnWeb(new Blob([contents], { type: mimeType }), filename);
    return { filename, uri, message: `Downloaded ${filename}` };
  }
  const uri = await writeNativeText(filename, contents);
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, { mimeType, dialogTitle: filename });
  }
  return { filename, uri, message: `Saved ${filename} on this device` };
}

export async function copyText(contents: string): Promise<SavedExport> {
  await Clipboard.setStringAsync(contents);
  return { filename: 'summary.txt', uri: '', message: 'Summary copied. Paste it into a text or email.' };
}
