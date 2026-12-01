/**
 * Reads a PDF's text in the browser with pdf.js (loaded on demand, so it
 * doesn't slow down the rest of the app). The file never leaves the device.
 */
import type { PdfLine, PdfPage } from '../topics/pdf/types';

type Item = { str: string; transform: number[]; width: number; height: number };

export class NoTextError extends Error {}

export async function readPdf(data: ArrayBuffer, onProgress?: (done: number, total: number) => void): Promise<PdfPage[]> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  const pages: PdfPage[] = [];
  let chars = 0;
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const items = (tc.items as unknown[]).filter((it): it is Item => typeof (it as Item).str === 'string' && (it as Item).str.trim() !== '');
    const lines = toLines(items);
    chars += lines.reduce((a, l) => a + l.text.length, 0);
    pages.push({ lines });
    page.cleanup();
    onProgress?.(i, doc.numPages);
  }
  await task.destroy();
  if (chars < 200) throw new NoTextError('This PDF has almost no selectable text. It may be scanned images.');
  return pages;
}

/** Group text items into lines by baseline, left to right. */
function toLines(items: Item[]): PdfLine[] {
  const rows = items
    .map((it) => ({
      str: it.str,
      x: it.transform[4] ?? 0,
      y: it.transform[5] ?? 0,
      w: it.width,
      size: Math.hypot(it.transform[2] ?? 0, it.transform[3] ?? 0) || it.height || 10,
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: { y: number; size: number; parts: typeof rows }[] = [];
  for (const r of rows) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - r.y) <= Math.max(2, Math.min(last.size, r.size) * 0.5)) {
      last.parts.push(r);
      last.size = Math.max(last.size, r.size);
    } else lines.push({ y: r.y, size: r.size, parts: [r] });
  }
  return lines.map((l) => {
    const parts = l.parts.sort((a, b) => a.x - b.x);
    let text = '';
    let end = -Infinity;
    for (const p of parts) {
      const gap = p.x - end;
      if (text && gap > p.size * 0.15 && !text.endsWith(' ') && !p.str.startsWith(' ')) text += ' ';
      text += p.str;
      end = p.x + p.w;
    }
    return { text: text.trim(), size: Math.round(l.size * 10) / 10 };
  });
}
