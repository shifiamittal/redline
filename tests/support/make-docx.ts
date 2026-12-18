/** Writes small Word files by hand, so tests never depend on a real contract or on a package. */
import { deflateRawSync } from "node:zlib";

type Parts = {
  /** What goes inside the document, made with `p` and the other functions below or written out. */
  body: string;
  styles?: string;
  numbering?: string;
  footnotes?: string;
  comments?: string;
  header?: string;
  footer?: string;
};

const NAMESPACES = [
  ["w", "http://schemas.openxmlformats.org/wordprocessingml/2006/main"],
  ["r", "http://schemas.openxmlformats.org/officeDocument/2006/relationships"],
  ["m", "http://schemas.openxmlformats.org/officeDocument/2006/math"],
  ["mc", "http://schemas.openxmlformats.org/markup-compatibility/2006"],
  ["wp", "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"],
  ["wps", "http://schemas.microsoft.com/office/word/2010/wordprocessingShape"],
  ["a", "http://schemas.openxmlformats.org/drawingml/2006/main"],
  ["pic", "http://schemas.openxmlformats.org/drawingml/2006/picture"],
  ["v", "urn:schemas-microsoft-com:vml"],
  ["w14", "http://schemas.microsoft.com/office/word/2010/wordml"],
].map(([prefix, uri]) => `xmlns:${prefix}="${uri}"`).join(" ");
const DECLARATION = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
const OFFICE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
const RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

export const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A piece of text. `properties` is what goes in `w:rPr`. */
export const r = (text: string, properties = "") =>
  `<w:r>${properties && `<w:rPr>${properties}</w:rPr>`}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
/** A paragraph of plain text, or of runs. `properties` is what goes in `w:pPr`. */
export const p = (content: string, properties = "") =>
  `<w:p>${properties && `<w:pPr>${properties}</w:pPr>`}${content.startsWith("<") ? content : content && r(content)}</w:p>`;
export const listItem = (content: string, list: number, level = 0) =>
  p(content, `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${list}"/></w:numPr>`);
export const table = (rows: string[][]) =>
  `<w:tbl>${rows.map((row) => `<w:tr>${row.map((cell) => `<w:tc>${p(cell)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;

/** List 1 is numbered "(a)" by Word and list 2 has bullets. */
export const NUMBERING = `<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="(%1)"/></w:lvl></w:abstractNum>
<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>`;

export function makeDocx({ body, ...others }: Parts, extraFiles: Record<string, string | Uint8Array> = {}): Uint8Array<ArrayBuffer> {
  const roots = { styles: "styles", numbering: "numbering", footnotes: "footnotes", comments: "comments", header: "hdr", footer: "ftr" };
  const included = (Object.keys(roots) as (keyof typeof roots)[]).filter((name) => others[name] !== undefined);
  return makeZip({
    "[Content_Types].xml": `${DECLARATION}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="${OFFICE}.document.main+xml"/>${included.map((name) => `<Override PartName="/word/${name}.xml" ContentType="${OFFICE}.${name}+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${DECLARATION}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RELATIONSHIP}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${DECLARATION}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="picture" Type="${RELATIONSHIP}/image" Target="media/picture.png"/>${included.map((name) => `<Relationship Id="${name}" Type="${RELATIONSHIP}/${name}" Target="${name}.xml"/>`).join("")}</Relationships>`,
    "word/document.xml": `${DECLARATION}<w:document ${NAMESPACES}><w:body>${body}<w:sectPr/></w:body></w:document>`,
    ...Object.fromEntries(included.map((name) => [`word/${name}.xml`, `${DECLARATION}<w:${roots[name]} ${NAMESPACES}>${others[name]}</w:${roots[name]}>`])),
    ...extraFiles,
  });
}

/** One paragraph for each line, with every run cut mid-word and Word's own clutter in between. */
export function splitIntoRuns(text: string): string {
  return text.trimEnd().split("\n").map((line, i) => {
    const pieces = line.match(/.{1,7}/gsu) ?? [];
    const runs = pieces.map((piece, j) => `${r(piece, j % 3 ? "" : "<w:b/>")}<w:proofErr w:type="spellStart"/>`);
    return `<w:p w:rsidR="00${i}">${runs.join(`<w:bookmarkStart w:id="${i}" w:name="b${i}"/><w:bookmarkEnd w:id="${i}"/>`)}</w:p>`;
  }).join("");
}

export function makeZip(files: Record<string, string | Uint8Array>): Uint8Array<ArrayBuffer> {
  const body: Buffer[] = [];
  const list: Buffer[] = [];
  let offset = 0;
  for (const [path, content] of Object.entries(files)) {
    const name = Buffer.from(path);
    const bytes = Buffer.from(content as string);
    const packed = deflateRawSync(bytes);
    const shared = [20, 0, 8, 0, 0, ...wide(checksum(bytes)), ...wide(packed.length), ...wide(bytes.length), name.length, 0];
    const local = record(0x04034b50, shared);
    body.push(local, name, packed);
    list.push(record(0x02014b50, [20, ...shared, 0, 0, 0, 0, 0, ...wide(offset)]), name);
    offset += local.length + name.length + packed.length;
  }
  const count = Object.keys(files).length;
  const contents = Buffer.concat(list);
  return Uint8Array.from(Buffer.concat([...body, contents, record(0x06054b50, [0, 0, count, count, ...wide(contents.length), ...wide(offset), 0])]));
}

const wide = (value: number) => [value & 0xffff, value >>> 16];

function record(signature: number, fields: number[]): Buffer {
  const bytes = Buffer.alloc(4 + fields.length * 2);
  bytes.writeUInt32LE(signature);
  fields.forEach((field, i) => bytes.writeUInt16LE(field, 4 + i * 2));
  return bytes;
}

function checksum(bytes: Buffer): number {
  let sum = ~0;
  for (const byte of bytes) {
    sum ^= byte;
    for (let bit = 0; bit < 8; bit++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
  }
  return ~sum >>> 0;
}
