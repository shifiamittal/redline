import { MAX_DOCUMENT_LENGTH } from "./analysis/types.ts";
import type { ReadNote, ReadRejection, ReadResult } from "./document-reader.ts";
import { childOf, elementsIn, parseXml } from "./xml.ts";
import type { XmlElement } from "./xml.ts";
import { TooBigError, unzipText, zipText } from "./zip.ts";

/** Unpacked. A 20-page contract is usually under 1 MB, and 10 MB can take a browser several seconds. */
const MOST_XML_BYTES = 10_000_000;

/**
 * Reads a Word file's text in the browser. mammoth finds the text, and its own
 * plain-text output isn't used because it glues lines together at a line break
 * and drops list numbers, footnotes and fields without a word. So this writes
 * the text out from mammoth's document, then compares it with every visible
 * character in the file. If any are missing the file is turned away.
 */
export async function readWord(bytes: Uint8Array<ArrayBuffer>): Promise<ReadResult> {
  try {
    const parts = await unzipText(bytes, (name) => /\.(?:xml|rels)$/i.test(name), MOST_XML_BYTES);
    return await readParts(parts);
  } catch (error) {
    return reject(error instanceof TooBigError ? "too-big" : "unreadable");
  }
}

async function readParts(parts: Map<string, string>): Promise<ReadResult> {
  const pathsOf = createPartFinder(parts);
  const [mainPath] = pathsOf("main");
  if (!mainPath) return reject("unsupported");

  const styles = readStyles(pathsOf("styles").map((path) => parseXml(parts.get(path)!)));
  const look = (paths: string[]) => lookAt(paths.map((path) => parseXml(parts.get(path)!)), styles);
  const body = look([mainPath]);
  const footnotes = look([...pathsOf("footnotes"), ...pathsOf("endnotes")]);
  if (!body.text) {
    if (body.notes.has("pictures")) return reject("no-text", []);
    return reject(body.hasUnreadable ? "missing-parts" : "no-words");
  }
  if (body.text.length > MAX_DOCUMENT_LENGTH) return reject("too-long");
  if (body.hasUnreadable || footnotes.hasUnreadable) return reject("missing-parts");

  const { document, messages } = await openWithMammoth(parts);
  if (messages.some((message) => message.includes("w:sym"))) return reject("missing-parts");
  const written = writeOut(document, styles);
  const symbols = body.symbols + footnotes.symbols;
  if (!hasSameCharacters(body.text + footnotes.text, written.allCharacters, symbols)) return reject("missing-parts");

  const notes = new Set<ReadNote>([...written.notes, ...body.notes, ...footnotes.notes]);
  // A page number is no loss, so only other words count.
  if (/\p{L}/u.test(look([...pathsOf("header"), ...pathsOf("footer")]).text.replace(/page|of/gi, ""))) notes.add("headers");
  return { ok: true, text: written.text, notes: [...notes] };
}

type Kind = "main" | "styles" | "footnotes" | "endnotes" | "header" | "footer";

function createPartFinder(parts: Map<string, string>): (kind: Kind) => string[] {
  const contentTypes = parts.get("[Content_Types].xml");
  const overrides = contentTypes ? elementsIn(parseXml(contentTypes)).filter((element) => element.name.endsWith("Override")) : [];
  const isWord = (type: string) => type.includes("wordprocessingml") || type.includes("ms-word");
  return (kind) => overrides
    .filter(({ attributes: { ContentType: type = "" } }) => isWord(type) && type.endsWith(`${kind}+xml`))
    .map(({ attributes: { PartName: name = "" } }) => name.replace(/^\//, ""))
    .filter((name) => parts.has(name));
}

type Styles = { hidden: Set<string>; numbered: Set<string> };

/** Styles that hide their text or number it, counting what a style takes from the one it's based on. */
function readStyles(roots: XmlElement[]): Styles {
  const byId = new Map(roots.flatMap(elementsIn).filter(({ name }) => name === "w:style").map((style) => [style.attributes["w:styleId"] ?? "", style]));
  const inherits = (id: string, test: (style: XmlElement) => boolean | undefined): boolean => {
    const seen = new Set<string>();
    for (let at: string | undefined = id; at && !seen.has(at); at = childOf(byId.get(at), "w:basedOn")?.attributes["w:val"]) {
      seen.add(at);
      const style = byId.get(at);
      const answer = style && test(style);
      if (answer !== undefined) return answer;
    }
    return false;
  };
  const ids = [...byId.keys()];
  return {
    hidden: new Set(ids.filter((id) => inherits(id, (style) => isOn(childOf(childOf(style, "w:rPr"), "w:vanish"))))),
    numbered: new Set(ids.filter((id) => inherits(id, (style) => {
      const numId = childOf(childOf(childOf(style, "w:pPr"), "w:numPr"), "w:numId")?.attributes["w:val"];
      return numId === undefined ? undefined : numId !== "0";
    }))),
  };
}

function isOn(element: XmlElement | undefined): boolean | undefined {
  return element && !["0", "false", "off"].includes(element.attributes["w:val"] ?? "");
}

const CHANGES = new Set(["w:ins", "w:del", "w:moveFrom", "w:moveTo", "w:cellIns", "w:cellDel"]);
const PICTURES = new Set(["pic:pic", "c:chart", "dgm:relIds", "v:imagedata", "w:object", "w:contentPart"]);
/** Another file inside this one, or a choice from a list, which mammoth leaves out. */
const UNREADABLE = new Set(["w:altChunk", "w:subDoc", "w:ddList"]);

type Look = {
  /** Every visible character that isn't a space, as Word would show it once tracked changes are accepted. */
  text: string;
  /** Characters kept as a font and a number, so they can be counted and not compared. */
  symbols: number;
  notes: Set<ReadNote>;
  hasUnreadable: boolean;
};

/** Looks through a part of the file for what mammoth doesn't report. */
function lookAt(roots: XmlElement[], styles: Styles): Look {
  const text: string[] = [];
  const notes = new Set<ReadNote>();
  let symbols = 0;
  let hasUnreadable = false;

  function visit(element: XmlElement, hidden: boolean): void {
    const { name } = element;
    if (CHANGES.has(name)) notes.add("tracked-changes");
    if (name === "w:del" || name === "w:moveFrom") return;
    if (PICTURES.has(name)) notes.add("pictures");
    if (UNREADABLE.has(name) || name === "w:cellDel") hasUnreadable = true;
    if (name === "w:commentReference") notes.add("comments");
    if (name === "w:sym") symbols++;
    if (name === "w:noBreakHyphen") text.push("‑");
    if (name === "w:softHyphen") text.push("­");
    if (name === "w:t" || name === "m:t") {
      const visible = element.children.filter((child) => typeof child === "string").join("").replace(/\s+/g, "");
      if (visible && hidden) notes.add("hidden-text");
      text.push(visible);
      return;
    }
    if (name === "mc:AlternateContent") {
      // The same thing written twice, for newer and older programs.
      const shown = childOf(element, "mc:Choice") ?? childOf(element, "mc:Fallback");
      if (shown) visit(shown, hidden);
      return;
    }
    const properties = childOf(element, name === "w:p" ? "w:pPr" : "w:rPr");
    if (name === "w:p") hidden = styles.hidden.has(childOf(properties, "w:pStyle")?.attributes["w:val"] ?? "");
    if (name === "w:r") {
      hidden = isOn(childOf(properties, "w:vanish")) ?? (hidden || styles.hidden.has(childOf(properties, "w:rStyle")?.attributes["w:val"] ?? ""));
    }
    for (const child of elementsIn(element)) visit(child, hidden);
  }

  for (const root of roots) visit(root, false);
  return { text: text.join(""), symbols, notes, hasUnreadable };
}

/** The parts of mammoth's document used here. Its own types leave the document out. */
type WordNode = {
  type: string;
  children?: WordNode[];
  value?: string;
  checked?: boolean;
  styleId?: string | null;
  numbering?: { isOrdered: boolean } | null;
  noteType?: string;
  noteId?: string;
  body?: WordNode[];
};
type WordDocument = WordNode & { notes: { resolve(reference: WordNode): WordNode | null; _notes: Record<string, WordNode> } };

/** What mammoth skips or misreads, written as something it reads the right way. */
const READ_AS: [RegExp, string][] = [
  [/(<\/?w:)(?:fldSimple|dir|bdo)(?=[\s/>])/g, "$1smartTag"],
  [/(<w:)cr(?=[\s/>])/g, "$1br"],
  [/(<w:)ptab(?=[\s/>])/g, "$1tab"],
  // List 0 means the number this style gives was taken off again, so the style is dropped too.
  [/<w:pStyle\b[^>]*>((?:(?!<\/w:pPr>|<w:pPrChange)[\s\S])*?<w:numId w:val="0"\s*\/>)/g, "$1"],
  // Read as an ordinary box, so the mark shown is the one in the file.
  [/(<\/?w14:)checkbox(?=[\s/>])/g, "$1box"],
];

async function openWithMammoth(parts: Map<string, string>): Promise<{ document: WordDocument; messages: string[] }> {
  const { default: mammoth } = await import("mammoth");
  const readable = new Map([...parts].map(([name, xml]) =>
    [name, name.endsWith(".xml") ? READ_AS.reduce((text, [from, to]) => text.replace(from, to), xml) : xml]));
  const zip = zipText(readable);
  let document: WordDocument | undefined;
  // In a browser mammoth takes an ArrayBuffer, and in Node the same thing under another name.
  const input = { arrayBuffer: zip, buffer: zip } as unknown as { arrayBuffer: ArrayBuffer };
  const { messages } = await mammoth.convertToHtml(input, {
    transformDocument(found: WordDocument) {
      document = found;
      return { ...found, children: [] };
    },
  });
  if (!document) throw new Error("mammoth gave no document.");
  return { document, messages: messages.map(({ message }) => message) };
}

type Written = { text: string; allCharacters: string; notes: Set<ReadNote> };

/** Each paragraph, list item and table cell ends with an empty line, so no two run together. */
function writeOut(document: WordDocument, styles: Styles): Written {
  const notes = new Set<ReadNote>();
  const references: WordNode[] = [];
  const characters: string[] = [];

  function write(node: WordNode, inParagraph = false): string {
    switch (node.type) {
      case "text":
        characters.push(node.value!);
        return node.value!;
      case "tab": return "\t";
      case "break": return "\n";
      case "checkbox": return node.checked ? "☒" : "☐";
      case "noteReference":
        references.push(node);
        return "";
      case "paragraph": {
        const text = writeAll(node.children, true);
        if (!text.trim()) return "";
        return `${inParagraph ? "\n\n" : ""}${listMark(node)}${text}\n\n`;
      }
      default: return writeAll(node.children, inParagraph);
    }
  }
  const writeAll = (nodes: WordNode[] = [], inParagraph = false): string => nodes.map((node) => write(node, inParagraph)).join("");

  /**
   * mammoth says that Word numbers a paragraph, and not what the number is. A
   * bullet goes in its place: without a mark, "work for rivals." under "You must
   * not:" would look like a sentence of its own.
   */
  function listMark({ numbering, styleId }: WordNode): string {
    if (!numbering && !styles.numbered.has(styleId ?? "")) return "";
    if (numbering?.isOrdered !== false) notes.add("automatic-numbers");
    return "• ";
  }

  let text = writeAll(document.children);
  const written = new Set<WordNode>();
  for (const reference of references) {
    const note = document.notes.resolve(reference);
    if (!note || written.has(note)) continue;
    written.add(note);
    const words = writeAll(note.body);
    if (words) notes.add("footnotes");
    text += words;
  }
  // Notes nothing points to, such as one whose mark was deleted, aren't shown by Word either.
  for (const note of Object.values(document.notes._notes)) {
    if (!written.has(note)) characters.push(charactersIn(note.body));
  }
  return { text, allCharacters: characters.join(""), notes };
}

function charactersIn(nodes: WordNode[] = []): string {
  return nodes.map((node) => (node.type === "text" ? node.value! : charactersIn(node.children))).join("");
}

/** Order isn't compared, because a text box is read after the paragraph it's attached to. */
function hasSameCharacters(inFile: string, read: string, symbols: number): boolean {
  const counts = new Map<string, number>();
  for (const character of inFile) counts.set(character, (counts.get(character) ?? 0) + 1);
  for (const character of read.replace(/\s+/g, "")) counts.set(character, (counts.get(character) ?? 0) - 1);
  const differences = [...counts.values()];
  return differences.every((count) => count <= 0) && -differences.reduce((total, count) => total + count, 0) === symbols;
}

function reject(reason: "no-text", pages: number[]): ReadResult;
function reject(reason: Exclude<ReadRejection["reason"], "no-text" | "scan-with-text">): ReadResult;
function reject(reason: ReadRejection["reason"], pages?: number[]): ReadResult {
  return { ok: false, reason, ...(pages && { pages }) } as ReadResult;
}
