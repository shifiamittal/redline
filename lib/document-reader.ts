import type { PDFDocumentProxy } from "pdfjs-dist";
import { MAX_DOCUMENT_LENGTH } from "./analysis/types.ts";
import { isClearlyNotEnglish } from "./language.ts";
import { lookAtPage } from "./pdf-page.ts";

export type ReadResult = { ok: true; text: string; notes: ReadNote[] } | ({ ok: false } & ReadRejection);

/** A way the text differs from what the person sees in their file. Always tell them. */
export type ReadNote =
  | "automatic-numbers" | "tracked-changes" | "footnotes" | "hidden-text" | "pictures" | "headers" | "comments"
  /** In a PDF: a picture covers a page that has little or no text on top of it. */
  | "picture-page"
  /** In a PDF: form answers or comments, which sit on top of the page and not in its text. */
  | "added-words";

export type ReadRejection =
  /** These pages (counted from 1) are pictures, so their words can't be read. A Word file has no page numbers to give. */
  | { reason: "no-text"; pages: number[] }
  /** These pages are pictures with hidden text behind them, which a scanner guessed and may have got wrong. */
  | { reason: "scan-with-text"; pages: number[] }
  | { reason:
      /** There is nothing in the file. */
      | "empty"
      /** It opens, and has no words and no pictures. */
      | "no-words"
      | "locked" | "unreadable" | "picture-file" | "old-word" | "unsupported"
      /** A Word file with something in it that can't be read and can't be pointed to. */
      | "missing-parts"
      | "not-english" | "too-long"
      /** Opening it could freeze the browser. */
      | "too-big" };

export const MOST_FILE_BYTES = 25_000_000;
export const MOST_PAGES = 500;
/** Three thousand dots by thirty thousand, or an A4 page at about 950 dots an inch. */
const MOST_PICTURE_DOTS = 90_000_000;
const LONGEST_READ_MS = 60_000;

/** A stray hidden mark isn't a scan's hidden text. */
const FEWEST_HIDDEN_CHARACTERS = 10;
/** A page number or "DocuSign Envelope ID" printed over a scan is shorter than this. */
const FEWEST_SHOWN_CHARACTERS = 200;

/**
 * Reads a PDF or Word file in the browser. The file goes nowhere. What it is
 * comes from its contents, because names and types are often wrong. `name` only
 * helps to say what's wrong with a file that can't be recognised.
 */
export async function readDocument(file: Blob, name = ""): Promise<ReadResult> {
  if (file.size === 0) return { ok: false, reason: "empty" };
  if (file.size > MOST_FILE_BYTES) return { ok: false, reason: "too-big" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await readKind(file, bytes, name);
  return result.ok && isClearlyNotEnglish(result.text) ? { ok: false, reason: "not-english" } : result;
}

async function readKind(file: Blob, bytes: Uint8Array<ArrayBuffer>, name: string): Promise<ReadResult> {
  const start = String.fromCharCode(...bytes.subarray(0, 1024));
  // A PDF may have a little of something else before it.
  if (start.includes("%PDF-")) return readPdf(file);
  if (start.startsWith("PK\x03\x04")) return (await import("./word-reader.ts")).readWord(bytes);
  if (start.startsWith("\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")) return { ok: false, reason: whatOldFileIs(bytes) };
  if (isPicture(start)) return { ok: false, reason: "picture-file" };
  if (start.startsWith("{\\rtf")) return { ok: false, reason: "unsupported" };
  return { ok: false, reason: /\.(?:pdf|docx?)$/i.test(name) ? "unreadable" : "unsupported" };
}

function isPicture(start: string): boolean {
  return /^(?:\x89PNG|\xff\xd8\xff|GIF8|II\*\0|MM\0\*|BM.{4}\0\0\0\0|RIFF.{4}WEBP|.{4}ftyp(?:hei|hev|mif1|avif))/s.test(start);
}

/**
 * Old Office programs kept several streams in one file, and a Word file with a
 * password is still kept that way. Each stream's name starts a 128-byte entry.
 */
function whatOldFileIs(bytes: Uint8Array): "locked" | "old-word" | "unsupported" {
  const names = new Set<string>();
  for (let at = 512; at + 128 <= bytes.length; at += 128) {
    const length = bytes[at + 64]! + bytes[at + 65]! * 256;
    if (length < 4 || length > 64 || length % 2) continue;
    const name = new TextDecoder("utf-16le").decode(bytes.subarray(at, at + length - 2));
    if (/^[\w ]+$/.test(name)) names.add(name);
  }
  if (names.has("WordDocument")) return "old-word";
  return names.has("EncryptedPackage") ? "locked" : "unsupported";
}

/**
 * Reads a PDF's text. The text is what pdf.js reports, with its line ends and
 * one more between pages: quotes are checked against this exact text, so nothing
 * here may tidy it.
 */
export async function readPdf(file: Blob): Promise<ReadResult> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    // Fail on a damaged page. The default skips it, and its terms would go unread.
    stopAtErrors: true,
    maxImageSize: MOST_PICTURE_DOTS,
    // pdf.js's warnings can quote the file, and nothing about a document is logged.
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<ReadResult>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, reason: "too-big" }), LONGEST_READ_MS);
  });
  const reading = task.promise.then((document) => readPages(document, pdfjs.OPS)).catch((error): ReadResult => {
    if (error?.name === "PasswordException") return { ok: false, reason: "locked" };
    return { ok: false, reason: /maximum allowed size/.test(error?.message) ? "too-big" : "unreadable" };
  });
  try {
    return await Promise.race([reading, tooSlow]);
  } finally {
    clearTimeout(timer);
    await task.destroy();
  }
}

async function readPages(document: PDFDocumentProxy, ops: typeof import("pdfjs-dist").OPS): Promise<ReadResult> {
  if (document.numPages > MOST_PAGES) return { ok: false, reason: "too-big" };
  let text = "";
  const pictures: number[] = [];
  const scans: number[] = [];
  const notes = new Set<ReadNote>();
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    const { items } = await page.getTextContent();
    const words = items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("");
    const drawing = await lookAtPage(page, ops);
    page.cleanup();

    text += words.endsWith("\n") ? words : `${words}\n`;
    if (text.length > MAX_DOCUMENT_LENGTH) return { ok: false, reason: "too-long" };
    if (drawing.addedCharacters) notes.add("added-words");
    const hasHiddenText = drawing.hiddenCharacters >= FEWEST_HIDDEN_CHARACTERS;
    if (!words.trim()) {
      if (drawing.hasPicture) pictures.push(number);
    } else if (drawing.isMostlyPicture && hasHiddenText) scans.push(number);
    else if (drawing.isMostlyPicture && drawing.shownCharacters < FEWEST_SHOWN_CHARACTERS) notes.add("picture-page");
    else if (hasHiddenText) notes.add("hidden-text");
  }
  if (scans.length) return { ok: false, reason: "scan-with-text", pages: scans };
  if (pictures.length) return { ok: false, reason: "no-text", pages: pictures };
  if (!text.trim()) return { ok: false, reason: "no-words" };
  return { ok: true, text, notes: [...notes] };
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
