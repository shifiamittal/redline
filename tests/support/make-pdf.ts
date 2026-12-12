import { createHash } from "node:crypto";

/**
 * Writes small, valid PDFs by hand so tests never depend on a real contract or
 * on a PDF-writing package. Text is wrapped and split over pages, so sentences
 * cross line ends and page ends the way they do in a real file.
 */
export function layOutPages(text: string, { lineWidth = 88, linesPerPage = 40 } = {}): string[][] {
  const lines = text.trimEnd().split("\n").flatMap((paragraph) => wrap(paragraph, lineWidth));
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += linesPerPage) pages.push(lines.slice(i, i + linesPerPage));
  return pages;
}

/** Lines of text, a page a scanner made with no text, or drawing steps made by the functions below. */
type Page = readonly string[] | "picture" | { draw: string };
type Options = {
  /** Encrypts the file. Whoever opens it needs `user`, which can be empty. */
  passwords?: { user: string; owner: string };
  /** The answer typed into a form box on the first page. */
  formAnswer?: string;
};

export function makePdf(pages: readonly Page[], { passwords, formAnswer }: Options = {}): Uint8Array<ArrayBuffer> {
  const FIRST_PAGE = 4;
  const id = Buffer.from("invented-file-id");
  const lock = passwords && createLock(passwords, id);
  const stream = (number: number, content: string, entries = "") => {
    const bytes = lock ? lock.encrypt(number, content) : content;
    return `<< ${entries}/Length ${bytes.length} >>\nstream\n${bytes}\nendstream`;
  };
  const formNumber = FIRST_PAGE + pages.length * 2;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${FIRST_PAGE + i * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ...pages.flatMap((page, i) => {
      const content = page === "picture" ? PICTURE : "draw" in page ? page.draw : drawLines(page);
      const form = formAnswer && i === 0 ? `/Annots [${formNumber} 0 R] ` : "";
      return [
        `<< /Type /Page ${form}/Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> /ExtGState << /Clear << /ca 0 >> >> >> /Contents ${FIRST_PAGE + i * 2 + 1} 0 R >>`,
        stream(FIRST_PAGE + i * 2 + 1, content),
      ];
    }),
    ...(formAnswer ? [
      `<< /Type /Annot /Subtype /Widget /FT /Tx /T (fee) /V (${formAnswer}) /F 4 /Rect [60 60 300 80] /AP << /N ${formNumber + 1} 0 R >> >>`,
      stream(formNumber + 1, `BT /F1 11 Tf 2 5 Td (${formAnswer}) Tj ET`, "/Type /XObject /Subtype /Form /BBox [0 0 240 20] /Resources << /Font << /F1 3 0 R >> >> "),
    ] : []),
    ...(lock ? [lock.entry] : []),
  ];

  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R${lock ? ` /Encrypt ${objects.length} 0 R /ID [<${id.toString("hex")}> <${id.toString("hex")}>]` : ""} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(Buffer.from(file, "latin1"));
}

/** A picture that fills this box. The page is 595 wide and 842 high. */
export function drawPicture({ width, height, left = 0, bottom = 0 }: { width: number; height: number; left?: number; bottom?: number }): string {
  return `q ${width} 0 0 ${height} ${left} ${bottom} cm BI /W 2 /H 2 /CS /G /BPC 8 /F /AHx ID 00FFFF00> EI Q\n`;
}

const PICTURE = drawPicture({ width: 400, height: 600, left: 90, bottom: 120 });

/** `hidden` draws the words so that nobody sees them, in either of the ways scanning programs do it. */
export function drawLines(lines: readonly string[], { hidden }: { hidden?: "unpainted" | "see-through" } = {}): string {
  const shown = lines.map((line) => `(${line.replace(/[\\()]/g, "\\$&")}) Tj T*`);
  return `q ${hidden === "see-through" ? "/Clear gs " : ""}BT ${hidden === "unpainted" ? "3 Tr " : ""}/F1 11 Tf 17 TL 60 780 Td\n${shown.join("\n")}\nET Q\n`;
}

/** The PDF standard's first kind of password lock: RC4 with a 40-bit key. */
function createLock({ user, owner }: { user: string; owner: string }, id: Buffer) {
  const PADDING = Buffer.from("28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A", "hex");
  const pad = (password: string) => Buffer.concat([Buffer.from(password, "latin1"), PADDING]).subarray(0, 32);
  const md5 = (...parts: Buffer[]) => createHash("md5").update(Buffer.concat(parts)).digest();
  const ownerEntry = rc4(md5(pad(owner)).subarray(0, 5), pad(user));
  const permissions = Buffer.alloc(4);
  permissions.writeInt32LE(-4);
  const key = md5(pad(user), ownerEntry, permissions, id).subarray(0, 5);
  return {
    entry: `<< /Filter /Standard /V 1 /R 2 /O <${ownerEntry.toString("hex")}> /U <${rc4(key, PADDING).toString("hex")}> /P -4 >>`,
    encrypt(objectNumber: number, content: string): string {
      const objectKey = md5(key, Buffer.from([objectNumber, objectNumber >> 8, 0, 0, 0])).subarray(0, 10);
      return rc4(objectKey, Buffer.from(content, "latin1")).toString("latin1");
    },
  };
}

/** By hand, because Node's own crypto no longer offers it. */
function rc4(key: Buffer, data: Buffer): Buffer {
  const box = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + box[i]! + key[i % key.length]!) % 256;
    [box[i], box[j]] = [box[j]!, box[i]!];
  }
  let i = 0;
  let j = 0;
  return Buffer.from(data.map((byte) => {
    i = (i + 1) % 256;
    j = (j + box[i]!) % 256;
    [box[i], box[j]] = [box[j]!, box[i]!];
    return byte ^ box[(box[i]! + box[j]!) % 256]!;
  }));
}

function wrap(paragraph: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of paragraph.split(" ")) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  return [...lines, line];
}
