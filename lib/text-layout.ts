/**
 * Reads the layout of raw extracted text: which line ends were put there by the
 * writer, and which only happened because a line was full. Nothing here changes
 * the text.
 */

export type Range = { start: number; end: number };

/** A line narrower than this isn't wrapped, so its ends are the writer's own. */
const NARROWEST_WRAPPED_LINE = 25;

/** Clause numbers and bullets: 10.3  4.  (a)  b)  iv.  • */
const MARKER = /^(?:\(?\d{1,3}(?:\.\d{1,3})*[.)]?|\(?[a-z]{1,2}\)|[a-z]\.|\(?[ivxlc]{1,6}[.)]|[•●▪◦*–—-])$/i;

export function isMarker(token: string): boolean {
  return MARKER.test(token);
}

/** A marker whose items are often pieces of one sentence, as in "(a) ...; or (b) ...". */
export function isListMarker(token: string): boolean {
  return isMarker(token) && !/\d/.test(token);
}

/**
 * Whether the line end between two words, with only whitespace between them, was
 * the writer's. `left` is just after the first word and `right` is the start of
 * the second. In wrapped text a line ends when the next word won't fit, so a line
 * that had clear room for it was ended on purpose.
 */
export function isWritersLineEnd(text: string, left: number, right: number): boolean {
  const gap = text.slice(left, right);
  if (!gap.includes("\n")) return false;
  if (/\n\s*\n/.test(gap)) return true;

  const line = lineAt(text, left - 1);
  const nextWord = tokenAt(text, right);
  if (isCapitals(line) && !isCapitals(nextWord)) return true;

  const width = widestLineNear(text, left);
  // Letters differ in width, so a line only counts as short when it clearly is.
  return width < NARROWEST_WRAPPED_LINE || line.length + 1 + nextWord.length < width * 0.8;
}

/**
 * Splits text into blocks for showing on screen, so full lines can re-flow to fit
 * a phone. The blocks and the whitespace between them cover the whole text.
 */
export function splitIntoBlocks(text: string): Range[] {
  const blocks: Range[] = [];
  let start = text.search(/\S/);
  if (start < 0) return blocks;
  for (const gap of text.matchAll(/\s*\n\s*/g)) {
    const left = gap.index;
    const right = left + gap[0].length;
    if (left <= start || right >= text.length) continue;
    const next = tokenAt(text, right);
    const startsClause = isMarker(next) && !/^\d+$/.test(next);
    const startsHeading = isCapitals(lineAt(text, right)) && !isCapitals(lineAt(text, left - 1));
    if (startsClause || startsHeading || isWritersLineEnd(text, left, right)) {
      blocks.push({ start, end: left });
      start = right;
    }
  }
  blocks.push({ start, end: text.trimEnd().length });
  return blocks;
}

function isCapitals(words: string): boolean {
  return /\p{Lu}{2}/u.test(words) && !/\p{Ll}/u.test(words);
}

function lineAt(text: string, at: number): string {
  const end = text.indexOf("\n", at);
  return text.slice(text.lastIndexOf("\n", at) + 1, end < 0 ? undefined : end).trim();
}

function tokenAt(text: string, start: number): string {
  return /^\S*/.exec(text.slice(start, start + 200))![0];
}

function widestLineNear(text: string, at: number): number {
  let from = at;
  let to = at;
  for (let i = 0; i < 12 && from > 0; i++) from = text.lastIndexOf("\n", from - 1);
  for (let i = 0; i < 12 && to >= 0; i++) to = text.indexOf("\n", to + 1);
  const lines = text.slice(Math.max(from, 0), to < 0 ? undefined : to).split("\n");
  return Math.max(...lines.map((line) => line.trim().length));
}
