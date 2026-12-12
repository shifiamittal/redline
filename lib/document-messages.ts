import { MAX_DOCUMENT_LENGTH, TOO_LONG } from "./analysis/types.ts";
import { MOST_FILE_BYTES, MOST_PAGES } from "./document-reader.ts";
import type { ReadNote, ReadRejection } from "./document-reader.ts";

const WHY_NO_PICTURES = "Redline doesn't read pictures of text, because one misread word would make its quotes wrong.";
const ASK_FOR_ORIGINAL = "Ask your client for the Word file, or a PDF saved straight from it.";

export const NOT_ENGLISH = "That contract doesn't look like it's in English, the only language Redline can check, so it hasn't been checked. If there's an English version, use that one.";

/** Why a file was turned away, and what to do about it. */
export function explainRejection(rejection: ReadRejection): string {
  switch (rejection.reason) {
    case "no-text": {
      const { pages } = rejection;
      if (!pages.length) return `That Word file has pictures in it and no text, so it's probably a scan. ${WHY_NO_PICTURES} ${ASK_FOR_ORIGINAL}`;
      const what = pages.length === 1 ? "is a picture with no text in it, probably a scan" : "are pictures with no text in them, probably scans";
      return `${listPages(pages)} of that PDF ${what}. ${WHY_NO_PICTURES} ${ASK_FOR_ORIGINAL}`;
    }
    case "scan-with-text": {
      const { pages } = rejection;
      const what = pages.length === 1 ? "is a scan" : "are scans";
      return `${listPages(pages)} of that PDF ${what}. The words behind the picture were guessed by a scanner, and one wrong guess would make Redline's quotes wrong. ${ASK_FOR_ORIGINAL}`;
    }
    case "picture-file":
      return `That file is a picture. ${WHY_NO_PICTURES} ${ASK_FOR_ORIGINAL}`;
    case "empty":
      return "That file has nothing in it. It may not have finished downloading. Download it again, or ask your client to send it again.";
    case "no-words":
      return "Redline opened that file but found no words in it. It may be blank, or its letters may be saved as shapes. Open it yourself to check, then paste the text if you can see some.";
    case "locked":
      return "That file is locked with a password, so Redline can't open it. Open it with the password, save a copy without one, and choose the copy. You can also paste the text.";
    case "unreadable":
      return "That file is damaged, or it isn't the kind of file its name says. Download it again or ask your client for a new copy. If it opens on your device, you can paste the text.";
    case "old-word":
      return "Redline can't read .doc files, an old type of Word file. Open it in Word, Pages or Google Docs, save it as .docx or PDF, and choose the new file.";
    case "unsupported":
      return "Redline can only read PDF and Word (.docx) files, and that's something else. Open it in the app it was made with, save it as a PDF, and choose that. You can also paste the text.";
    case "missing-parts":
      return "That Word file has something in it that Redline can't read, such as a formula, a drop-down list or another document placed inside it. Some words would be missing, so Redline hasn't used the file. Save it as a PDF and choose that.";
    case "not-english":
      return NOT_ENGLISH;
    case "too-long":
      return TOO_LONG;
    case "too-big":
      return `That file is too big or too complicated to open in your browser. The limit is ${MOST_FILE_BYTES / 1_000_000} MB and ${MOST_PAGES} pages. If it's full of pictures, save a copy without them, or paste the text.`;
  }
}

const NOTES: Record<ReadNote, string> = {
  "automatic-numbers": "Word numbers some of this contract's clauses by itself, and Redline can't read those numbers. You'll see a bullet (•) where each number was. If you ask a question, use the clause's words and not its number.",
  "tracked-changes": "This file has tracked changes that nobody has accepted or rejected yet. Redline read it as if they were all accepted: added words are in, and deleted words are out.",
  footnotes: "Redline moved this contract's footnotes to the end and left out the small numbers that point to them. A footnote can change what a sentence means, so check them in your own copy.",
  "hidden-text": "This file has words that stay hidden when you open it. Redline read them along with the rest, so it may quote a sentence you can't find.",
  pictures: "This file has pictures, charts or other objects in it. Redline hasn't read any words inside them.",
  headers: "Redline hasn't read the words at the very top and bottom of the pages (the header and footer). Check them yourself.",
  comments: "This file has comments in the margin. Redline hasn't read them.",
  "picture-page": "At least one page of this PDF is mostly a picture. Redline hasn't read any words inside the picture. If that page is a scan, the words it did read there may be wrong, so check the page yourself.",
  "added-words": "Some words were added on top of this PDF, such as answers typed into a form. Redline hasn't read them, so check them yourself.",
};

/** How the text Redline read differs from what the person sees in their file. */
export function explainNote(note: ReadNote): string {
  return NOTES[note];
}

export function isReadNote(value: unknown): value is ReadNote {
  return typeof value === "string" && Object.hasOwn(NOTES, value);
}

export const FILE_HELP = `PDF or Word (.docx), in English. It can be up to ${MOST_FILE_BYTES / 1_000_000} MB, with up to ${MAX_DOCUMENT_LENGTH.toLocaleString("en-GB")} characters of text, which is about 20 pages.`;

function listPages(pages: number[]): string {
  const list = new Intl.ListFormat("en-GB").format(pages.map(String));
  return `${pages.length === 1 ? "Page" : "Pages"} ${list}`;
}
