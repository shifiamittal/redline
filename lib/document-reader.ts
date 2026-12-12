import type { PDFDocumentProxy } from "pdfjs-dist";

export type ReadResult = { ok: true; text: string } | ({ ok: false } & ReadRejection);

export type ReadRejection =
  /** These pages (counted from 1) are pictures, so their words can't be read. */
  | { reason: "no-text"; pages: number[] }
  /** Damaged, locked or not a PDF. */
  | { reason: "unreadable" };

/**
 * Reads a PDF's text in the browser. The file goes nowhere. The text is what
 * pdf.js reports, with its line ends and one more between pages: quotes are
 * checked against this exact text, so nothing here may tidy it.
 */
export async function readPdf(file: Blob): Promise<ReadResult> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    // Fail on a damaged page. The default skips it, and its terms would go unread.
    stopAtErrors: true,
    // pdf.js's warnings can quote the file, and nothing about a document is logged.
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  try {
    const document = await task.promise;
    const pages: string[] = [];
    const pictures: number[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const text = await readPage(document, number);
      pages.push(text);
      if (!text.trim() && (await hasPicture(document, number, pdfjs.OPS))) pictures.push(number);
    }
    const text = pages.map((page) => (page.endsWith("\n") ? page : `${page}\n`)).join("");
    if (!text.trim()) return { ok: false, reason: "no-text", pages: pages.map((_, i) => i + 1) };
    if (pictures.length) return { ok: false, reason: "no-text", pages: pictures };
    return { ok: true, text };
  } catch {
    return { ok: false, reason: "unreadable" };
  } finally {
    await task.destroy();
  }
}

async function readPage(document: PDFDocumentProxy, number: number): Promise<string> {
  const page = await document.getPage(number);
  const { items } = await page.getTextContent();
  return items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("");
}

type Operations = typeof import("pdfjs-dist").OPS;

async function hasPicture(document: PDFDocumentProxy, number: number, ops: Operations): Promise<boolean> {
  const page = await document.getPage(number);
  const { fnArray } = await page.getOperatorList();
  const pictures = [
    ops.paintImageXObject, ops.paintImageXObjectRepeat, ops.paintImageMaskXObject,
    ops.paintImageMaskXObjectGroup, ops.paintImageMaskXObjectRepeat,
    ops.paintInlineImageXObject, ops.paintInlineImageXObjectGroup, ops.paintSolidColorImageMask,
  ];
  return fnArray.some((operation) => pictures.includes(operation));
}

/** Loaded only when a PDF is chosen. The legacy build also runs on older phones. */
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    // The build copies the worker into this site's own files, so no other site is contacted.
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).href;
  }
  return pdfjs;
}
