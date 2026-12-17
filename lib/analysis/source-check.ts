import { isListMarker, isMarker, isWritersLineEnd } from "../text-layout.ts";

/** `text` is always `document.slice(start, end)`, never the model's own string. */
export type SourceSentence = { start: number; end: number; text: string };

/**
 * Finds quoted sentences in a document. The document is kept raw.
 *
 * Why whitespace is compared loosely: a PDF puts a line end in the middle of a
 * sentence where the page ran out, and a model asked for that sentence writes a
 * space. Which kind of blank separates two words, and how many, carries no
 * meaning, so any run of whitespace matches any other run. Whitespace never
 * matches nothing, and every other character must be identical: case, commas,
 * curly quotes and hyphens included. What is returned is the document's own
 * slice, so a reader is never shown the model's typing.
 *
 * Why a match is not enough: "the Freelancer may work for rivals" can be copied
 * word for word out of a sentence that says the opposite. Both ends of a quote
 * must fall where a sentence could begin and end (see `startsSentence` and
 * `endsSentence`). Where the text is ambiguous the quote is accepted, so a whole
 * sentence isn't lost to a guess about punctuation.
 */
export function createSourceCheck(document: string): (quote: string) => SourceSentence | null {
  const placesOf = createSearch(document);
  return (quote) => {
    for (const { start, end } of saysSomething(collapse(quote)) ? placesOf(quote) : []) {
      if (startsSentence(document, start) && endsSentence(document, end)) {
        return { start, end, text: document.slice(start, end) };
      }
    }
    return null;
  };
}

/** Too little to tell which sentence a piece came from. */
const MIN_PIECE_WORDS = 4;
/** A "sentence" longer than this is more likely a page of text with no full stops. */
const MAX_WHOLE_LENGTH = 2000;

/**
 * Finds the whole sentence that a quoted piece was copied out of, for a quote the
 * source check refused. It says nothing about whether a claim made from the piece
 * is true of the sentence, so that claim can't be kept.
 *
 * A model that leaves off a sentence's opening often gives what is left a capital,
 * so the first letter may differ in case. Null if the piece isn't there, or is in
 * two different sentences.
 */
export function createWholeSentenceFinder(document: string): (piece: string) => SourceSentence | null {
  const placesOf = createSearch(document);
  const findSentence = createSourceCheck(document);
  return (quote) => {
    const piece = collapse(quote);
    if (piece.split(" ").length < MIN_PIECE_WORDS) return null;
    const first = piece[0]!;
    const spellings = new Set([piece, first.toLowerCase() + piece.slice(1), first.toUpperCase() + piece.slice(1)]);
    const wholes = new Map<number, SourceSentence>();
    for (const place of [...spellings].flatMap((spelling) => [...placesOf(spelling)])) {
      const whole = widen(document, place);
      if (!whole) return null;
      wholes.set(whole.start, whole);
    }
    const [whole, another] = wholes.values();
    if (!whole || another) return null;
    const found = findSentence(whole.text);
    return found?.start === whole.start && found.end === whole.end ? found : null;
  };
}

/** Moves both ends outwards, a word at a time, to where a sentence begins and ends. */
function widen(document: string, { start, end }: { start: number; end: number }): SourceSentence | null {
  // A piece that begins or ends inside a word isn't a quote of anything.
  if (/[\p{L}\p{N}]/u.test(document[start - 1] ?? "") || /[\p{L}\p{N}]/u.test(document[end] ?? "")) return null;
  while (!startsSentence(document, start)) {
    const left = document.slice(0, start).trimEnd().length;
    if (left === 0 || end - start > MAX_WHOLE_LENGTH) return null;
    start = lastTokenStart(document, left);
  }
  while (!endsSentence(document, end)) {
    const next = /^\s*\S+/.exec(document.slice(end, end + MAX_WHOLE_LENGTH));
    if (!next || end - start > MAX_WHOLE_LENGTH) return null;
    end += next[0].length;
  }
  return { start, end, text: document.slice(start, end) };
}

const collapse = (text: string) => text.trim().replace(/\s+/g, " ");

/** Every place some words are in a document, with any run of whitespace matching any other. */
function createSearch(document: string): (words: string) => Generator<{ start: number; end: number }> {
  let collapsed = "";
  const rawIndex: number[] = [];
  for (const { index, 0: run } of document.matchAll(/\s+|\S+/g)) {
    const isSpace = !run.trim();
    collapsed += isSpace ? " " : run;
    for (let i = 0; i < (isSpace ? 1 : run.length); i++) rawIndex.push(index + i);
  }
  return function* (words) {
    const wanted = collapse(words);
    if (!wanted) return;
    for (let at = collapsed.indexOf(wanted); at >= 0; at = collapsed.indexOf(wanted, at + 1)) {
      yield { start: rawIndex[at]!, end: rawIndex[at + wanted.length - 1]! + 1 };
    }
  };
}

/** Every sentence a claim rests on, or null if it quotes none or any one of them isn't found. */
export function findEvery(findSentence: (quote: string) => SourceSentence | null, quotes: string[]): SourceSentence[] | null {
  const sources = quotes.map(findSentence).filter((source) => source !== null);
  return sources.length > 0 && sources.length === quotes.length ? sources : null;
}

const OPENERS = "([\"'“‘«";
const CLOSERS = ")]\"'”’»";

/** Always followed by more of the same sentence. */
const NEVER_ENDS = new Set("e.g i.e mr mrs ms messrs dr prof hon rev vs v cf viz".split(" "));
/** Followed by a number, these are a reference: "No. 5", "cl. 4". */
const BEFORE_NUMBER = new Set("no nos para paras p pp cl cls sec secs art arts fig figs sched vol ref tel approx".split(" "));
/** May end a sentence or sit inside one, so a small letter next means it carries on. */
const MAY_END = new Set(
  "inc ltd co corp llc llp plc bros pty etc al est min max incl excl ext dept misc sr jr esq st ave rd ed eds hr hrs wk wks mo mos yr yrs qty jan feb mar apr jun jul aug sep sept oct nov dec"
    .split(" ").concat(...BEFORE_NUMBER),
);

/** A heading or a number on its own is not something a contract says. */
function saysSomething(quote: string): boolean {
  const words = quote.split(" ").filter((word) => /[\p{L}\p{N}]/u.test(word) && !isMarker(word));
  return words.length >= 2 && (/[.!?]/.test(quote.slice(-2)) || /\p{Ll}/u.test(quote));
}

/**
 * A sentence can begin at the start of the text, after a sentence that ended, on
 * a new line the writer started, or after a clause number or short label that
 * itself sits in one of those places.
 */
function startsSentence(text: string, at: number): boolean {
  let start = at;
  while (start > 0 && OPENERS.includes(text[start - 1]!)) start--;
  const left = text.slice(0, start).trimEnd().length;
  if (left === 0) return !isListPiece(text, at);
  if (left === start) return false;
  if (isBreak(text, left, start)) return !isListPiece(text, at);

  const before = lastTokenStart(text, left);
  const token = text.slice(before, left);
  if (isMarker(token)) {
    const first = text[at]!;
    // "(b) reuse the code" belongs to "must not:", and "30 Days" may be a line that wrapped.
    const needsCapital = isListMarker(token) || /^\d+$/.test(token);
    return !(needsCapital && isSmallLetter(first)) && startsSentence(text, before);
  }
  return /[:–—-]$/.test(token) && followsLabel(text, left);
}

function endsSentence(text: string, at: number): boolean {
  let end = at;
  while (end < text.length && CLOSERS.includes(text[end]!)) end++;
  const right = end + (/^\s*/.exec(text.slice(end))![0].length);
  return right === text.length || (right > end && isBreak(text, end, right));
}

/** Whether one sentence can have ended at `left` and another begin at `right`. */
function isBreak(text: string, left: number, right: number): boolean {
  let wordEnd = left;
  while (wordEnd > 0 && CLOSERS.includes(text[wordEnd - 1]!)) wordEnd--;
  const next = firstLetterAfterMarkers(text, right);
  const carriesOn = isSmallLetter(next);

  if (/[.!?]/.test(text[wordEnd - 1] ?? "")) {
    if (wordEnd < left && carriesOn) return false;
    if (text[wordEnd - 1] !== ".") return true;
    const word = text.slice(lastTokenStart(text, wordEnd), wordEnd - 1).replace(/^[^\p{L}\p{N}]+/u, "").toLowerCase();
    if (NEVER_ENDS.has(word)) return false;
    if (BEFORE_NUMBER.has(word) && /\d/.test(text[right] ?? "")) return false;
    const mayEnd = MAY_END.has(word) || /^\p{L}$/u.test(word) || /\p{L}\.\p{L}/u.test(word);
    return !(mayEnd && carriesOn);
  }

  // No full stop: only a line the writer ended, such as a heading, can be a break.
  const lastWord = text.slice(lastTokenStart(text, left), left);
  if (/[:;,&/–—-]$/.test(lastWord) || /^(?:and|or|the|a|an|of|to|not|by|for|with)$/i.test(lastWord)) return false;
  return !carriesOn && isWritersLineEnd(text, left, right);
}

/** "(b) reuse the code": a lettered item in small letters continues its lead-in. */
function isListPiece(text: string, at: number): boolean {
  const token = /^\S+/.exec(text.slice(at, at + 20))?.[0] ?? "";
  const previous = text.slice(0, at).trimEnd();
  const marker = isListMarker(token) ? token : text.slice(lastTokenStart(text, previous.length), previous.length);
  return isListMarker(marker) && isSmallLetter(isListMarker(token) ? firstLetterAfterMarkers(text, at) : text[at]!);
}

/**
 * "Payment: The Client will pay": a run-in heading of up to five words. Words
 * such as "must not" make it the lead-in to what follows instead of a heading.
 */
function followsLabel(text: string, left: number): boolean {
  let start = left;
  for (let words = 1; words <= 5 && start > 0; words++) {
    start = lastTokenStart(text, text.slice(0, start).trimEnd().length);
    const label = text.slice(start, left).replace(/\s*[:–—-]$/, "");
    if (/\b(?:not|never|no|shall|must|may|will|can|cannot|agrees?|unless|if|except)\b/i.test(label)) return false;
    const isTitle = label.split(/\s+/).every((word, i) =>
      /^[^\p{Ll}]/u.test(word) || (i > 0 && /^(?:and|or|of|the|to|for|on|in|by)$/.test(word)));
    if (!isTitle) return false;
    if (label && !isMarker(label) && startsSentence(text, start)) return true;
  }
  return false;
}

function lastTokenStart(text: string, end: number): number {
  let start = end;
  while (start > 0 && !/\s/.test(text[start - 1]!)) start--;
  return start;
}

function firstLetterAfterMarkers(text: string, at: number): string {
  let rest = text.slice(at, at + 60);
  for (let token = /^\S+/.exec(rest)?.[0]; token && isMarker(token); token = /^\S+/.exec(rest)?.[0]) {
    rest = rest.slice(token.length).trimStart();
  }
  while (rest && OPENERS.includes(rest[0]!)) rest = rest.slice(1);
  return rest[0] ?? "";
}

function isSmallLetter(character: string): boolean {
  return /\p{Ll}/u.test(character);
}
