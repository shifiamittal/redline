/**
 * Checks that every figure in a claim is in the sentences it rests on. The source
 * check proves a sentence is in the document; this catches a claim that takes a
 * date, amount, percentage, count or length of time from somewhere else.
 *
 * Values are compared, not spelling: "five" is 5, "1,200" is "1200", and
 * "1 March" is "March 1st". Nothing is worked out. "One year" isn't found in "12
 * months", nor 12 in "six and six", because the reader would have to take the
 * sum on trust. Where a claim's figure could be read two ways the claim is given
 * the benefit of the doubt, so this finds figures that are plainly absent and
 * can't show that a figure is used correctly.
 */
export function unsupportedFigures(claim: string, sentences: readonly string[]): string[] {
  return unsupported(claim, sentences).map(({ written }) => written);
}

/**
 * The dates, sums of money and other large numbers in new wording that aren't in
 * the document. New lengths of time and percentages are left out: wording that
 * proposes a change may propose those.
 */
export function newDatesAndSums(wording: string, document: readonly string[]): string[] {
  return unsupported(wording, document)
    .filter(({ date, month, unit, value }) => date || month || unit === "date" || MONEY.has(unit ?? "") || (!unit && value! >= 100))
    .map(({ written }) => written);
}

function unsupported(claim: string, sentences: readonly string[]): Figure[] {
  const present = sentences.map(read);
  const numbers = present.flatMap((sentence) => sentence.numbers);
  const dates = new Set(present.flatMap((sentence) => sentence.dates));
  const months = new Set(present.flatMap((sentence) => sentence.months));

  return figuresIn(read(claim)).filter((figure) => {
    if (figure.date) return !dates.has(figure.date);
    if (figure.month) return !months.has(figure.month);
    const same = numbers.filter(({ value }) => value === figure.value);
    if (isLooseOne(figure)) return !same.some(({ noun }) => noun === figure.noun) && numbers.some(({ value, noun }) => value !== 1 && noun === figure.noun);
    return !same.some(({ unit }) => !unit || !figure.unit || unit === figure.unit);
  });
}

type Token = {
  written: string;
  /** In small letters, without any possessive ending. Empty for a number in digits. */
  word: string;
  value?: number;
  unit?: string | undefined;
  ordinal?: boolean;
  /** Only spaces or a hyphen come between this and the token before it. */
  joined: boolean;
};
type Figure = {
  written: string;
  value?: number;
  /** What the number counts, when that is time, money, a percentage or a day of a month. */
  unit?: string | undefined;
  /** The word after it, without its plural ending. */
  noun?: string;
  /** "16/3" */
  date?: string;
  month?: number;
  ordinal?: boolean;
  inWords?: boolean;
  /** An "a" that may or may not be a number: "for a year", "2,400 pounds a year". */
  article?: "counting" | "other";
};
type Reading = { numbers: Figure[]; dates: string[]; months: number[]; stated: Figure[] };

const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const SMALL_ORDINALS = "zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth".split(" ");
const WORDS = new Map<string, number>([
  ...SMALL.map((word, i) => [word, i] as const), ...TENS.map((word, i) => [word, (i + 2) * 10] as const), ["nil", 0], ["twice", 2],
]);
const ORDINALS = new Map<string, number>([...SMALL_ORDINALS.map((word, i) => [word, i] as const), ["twentieth", 20], ["thirtieth", 30]]);
const MULTIPLIERS = new Map([["dozen", 12], ["hundred", 100], ["thousand", 1e3], ["million", 1e6], ["billion", 1e9]]);

const MONTHS = "january february march april may june july august september october november december".split(" ");
const BEFORE_MONTH = new Set("in of by until till from since during before after early mid late through".split(" "));
const DATE_JOINERS = new Set(["and", "to", "or", "until", "through", "of", "the"]);

const TIME: Record<string, string> = { hourly: "hour", daily: "day", weekly: "week", monthly: "month", yearly: "year", annual: "year", annually: "year" };
const UNITS = new Map([
  ...["minute", "hour", "day", "week", "fortnight", "month", "year"].map((unit) => [unit, unit] as const),
  ["£", "£"], ["pound", "£"], ["gbp", "£"], ["sterling", "£"], ["$", "$"], ["dollar", "$"], ["usd", "$"], ["€", "€"], ["euro", "€"], ["eur", "€"],
  ["%", "%"], ["percent", "%"],
]);
const MONEY = new Set(["£", "$", "€"]);
const TIMES = new Set(["minute", "hour", "day", "week", "fortnight", "month", "year"]);
/** Can come between a number and what it counts: "ten clear Working Days". */
const PASSED_OVER = new Set("working business calendar clear full whole consecutive further additional extra more".split(" "));

/**
 * In order: a date in figures, an amount or number, then a word. A number stuck
 * to the end of a letter, as in "HTML5", is part of a name.
 */
const TOKENS = new RegExp([
  String.raw`(?<![\p{L}\d./-])(?<a>\d{1,4})(?<sep>[/.-])(?<b>\d{1,2})\k<sep>(?<c>\d{4}|\d{2})(?![\d/]|[.-]\d)`,
  String.raw`(?<![\p{L}\d]|\d[.,])(?<money>[£$€]\s?)?(?<digits>\d{1,3}(?:[,  ]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:(?<ending>st|nd|rd|th|k|m|bn)(?![\p{L}\d]))?`,
  String.raw`%|\p{L}+(?:['’]\p{L}+)*`,
].join("|"), "giu");

/** Everything a text says in figures. A sentence is read generously, and `stated` strictly, for a claim. */
function read(text: string): Reading {
  const reading: Reading = { numbers: [], dates: [], months: [], stated: [] };
  const tokens = joinNumberWords(tokenise(text, reading));
  const inDate = new Set<number>();

  tokens.forEach((token, i) => {
    const month = monthAt(tokens, i);
    if (month === null) return;
    const before = daysBeside(tokens, i, -1);
    const days = before.length > 0 ? before : daysBeside(tokens, i, 1);
    for (const day of days) {
      inDate.add(day);
      reading.dates.push(`${tokens[day]!.value}/${month}`);
    }
    if (isYear(tokens[i + 1])) inDate.add(i + 1);
    reading.months.push(month);
    // A claim's own day belongs to the month only when it is right beside it.
    const own = days.find((day) => Math.abs(day - i) === 1 || (day === i - 2 && tokens[i - 1]!.word === "of"));
    const written = own === undefined ? token.written : own < i ? `${tokens[own]!.written} ${token.written}` : `${token.written} ${tokens[own]!.written}`;
    reading.stated.push(own === undefined ? { written, month } : { written, date: `${tokens[own]!.value}/${month}` });
    if (own !== undefined) tokens[own]!.written = "";
  });

  tokens.forEach((token, i) => {
    const next = whatFollows(tokens, i);
    const number = (value: number, more: Partial<Figure> = {}) => {
      const unit = inDate.has(i) ? "date" : token.unit ?? UNITS.get(next.noun) ?? (next.noun === "per" && next.after === "cent" ? "%" : undefined);
      const figure = { written: `${token.written} ${unit && unit !== "date" && !token.unit ? next.written : ""}`.trim(), value, unit, noun: next.noun, ...more };
      reading.numbers.push(figure);
      if (token.written) reading.stated.push(figure);
    };
    if (token.value !== undefined) {
      number(token.value, { ordinal: token.ordinal && token.word !== "", inWords: token.word !== "" });
    } else if (["a", "an", "another", "each", "per", "every"].includes(token.word) && TIMES.has(next.noun)) {
      const counting = token.word === "another" || ["for", "within", "after", "last", "lasts"].includes(tokens[i - 1]?.word ?? "");
      number(1, { article: counting ? "counting" : "other" });
    } else if (["single", "sole"].includes(token.word)) {
      number(1, { article: "other" });
    } else if (token.word in TIME) {
      reading.numbers.push({ written: token.written, value: 1, unit: TIME[token.word] });
    }
  });
  return reading;
}

/** What a claim has to answer for. Ordinary words that only look like figures are left out. */
function figuresIn({ stated }: Reading): Figure[] {
  return stated.filter(({ value, article, ordinal, noun, inWords }) => {
    if (article) return article === "counting";
    // "The first six", "a second look" and "third party", but not "the first day of each month".
    if (ordinal) return noun === "day" || noun === "of" || value! >= 10;
    if (value === 1 && inWords) return noun !== "of";
    return true;
  });
}

/** "One" is often "a" or "either", so it only fails when the sentences give another number of the same thing. */
function isLooseOne({ value, inWords, unit }: Figure): boolean {
  return value === 1 && inWords === true && !unit;
}

function tokenise(text: string, reading: Reading): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of text.matchAll(TOKENS)) {
    const { a, b, c, money, digits, ending } = match.groups!;
    const gap = text.slice(end, match.index);
    const joined = match.index > 0 && /^[\s-]*$/.test(gap);
    const written = match[0].trim();
    end = match.index + match[0].length;
    if (a && b && c) {
      readNumericDate(written, [a, b, c], reading);
      continue;
    }
    if (!digits) {
      tokens.push({ written, word: written.toLowerCase().replace(/['’].*$/, ""), joined });
      continue;
    }
    const suffix = ending?.toLowerCase() ?? "";
    const isOrdinal = ["st", "nd", "rd", "th"].includes(suffix);
    // "£2m" is two million, and "2m" may be two metres.
    const times = suffix === "k" ? 1e3 : money && suffix === "m" ? 1e6 : money && suffix === "bn" ? 1e9 : 1;
    const value = round(Number(digits.replace(/[,  ]/g, "")) * times);
    tokens.push({ written, word: "", value, unit: money && UNITS.get(money.trim()), ordinal: isOrdinal, joined });
  }
  return tokens;
}

/**
 * 16/03/2026 can only be 16 March. 03/04/2026 is April to one reader and March to
 * another, so it supports neither, and only the same numbers match it.
 */
function readNumericDate(written: string, parts: [string, string, string], reading: Reading): void {
  const [a, b, c] = parts.map(Number) as [number, number, number];
  const yearFirst = parts[0].length === 4;
  const year = yearFirst ? a : c < 100 ? c + 2000 : c;
  const [first, second] = yearFirst ? [c, b] : [a, b];
  const [day, month] = !yearFirst && second > 12 ? [second, first] : [first, second];
  const isPlain = yearFirst || first > 12 || second > 12 || first === second;
  for (const value of [first, second, year]) reading.numbers.push({ written, value, unit: "date" });
  reading.stated.push({ written, value: year, unit: "date" });
  if (isPlain) {
    reading.dates.push(`${day}/${month}`);
    reading.months.push(month);
    reading.stated.push({ written, date: `${day}/${month}` });
  } else {
    for (const value of [first, second]) reading.stated.push({ written, value, unit: "date" });
  }
}

/** Turns "one thousand two hundred and fifty" and "1.5 million" into one number each. */
function joinNumberWords(tokens: Token[]): Token[] {
  const result: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const first = tokens[i]!;
    let total = 0;
    let current = first.value ?? WORDS.get(first.word) ?? ORDINALS.get(first.word) ?? (MULTIPLIERS.has(first.word) ? 1 : undefined);
    if (current === undefined) {
      result.push(first);
      continue;
    }
    let ordinal = first.ordinal || ORDINALS.has(first.word);
    let last = MULTIPLIERS.has(first.word) ? i - 1 : i;
    let room = first.value === undefined && TENS.includes(first.word) ? 10 : 0;
    while (!ordinal) {
      const next = tokens[last + 1];
      if (!next || (last + 1 > i && !next.joined)) break;
      const times = MULTIPLIERS.get(next.word);
      if (times) {
        if (times >= 1e3) {
          total += current * times;
          current = 0;
        } else current *= times;
        room = times;
        last++;
        continue;
      }
      const skip = next.word === "and" && room >= 100 && tokens[last + 2]?.joined ? 1 : 0;
      const { word } = tokens[last + 1 + skip]!;
      const more = WORDS.get(word) ?? ORDINALS.get(word);
      if (!more || word === "twice" || more >= room) break;
      ordinal = ORDINALS.has(word);
      current += more;
      last += 1 + skip;
      room = TENS.includes(word) ? 10 : MULTIPLIERS.has(tokens[last + 1]?.word ?? "") ? room : 0;
    }
    const parts = tokens.slice(i, last + 1);
    result.push({ ...first, written: parts.map(({ written }) => written).join(" "), word: first.value === undefined ? first.word : "", value: round(total + current), ordinal });
    i = last;
  }
  return result;
}

/** Small words and names are months only where a date would put them, so "may" and "April" the person aren't. */
function monthAt(tokens: Token[], i: number): number | null {
  const { word, written } = tokens[i]!;
  const index = MONTHS.findIndex((month) => month === word || (word.length >= 3 && word.length <= 4 && word !== "mayo" && month.startsWith(word)));
  if (index < 0 || tokens[i]!.value !== undefined) return null;
  const before = tokens[i - 1];
  const beforeIsDay = isDay(before) || (before?.word === "of" && isDay(tokens[i - 2]));
  const after = tokens[i + 1];
  if (written[0] === written[0]!.toLowerCase()) return beforeIsDay && isYear(after) ? index + 1 : null;
  if (beforeIsDay || ((isDay(after) || isYear(after)) && after!.joined)) return index + 1;
  return word === MONTHS[index] && BEFORE_MONTH.has(before?.word ?? "") ? index + 1 : null;
}

/** The days given with a month, so that "3 and 10 June" is two dates. */
function daysBeside(tokens: Token[], month: number, step: 1 | -1): number[] {
  const days: number[] = [];
  for (let i = month + step; tokens[i]; i += step) {
    if (isDay(tokens[i])) {
      // After a month, a day straight after another is the start of something else.
      if (step === 1 && days.length > 0 && !DATE_JOINERS.has(tokens[i - 1]!.word) && tokens[i]!.joined) break;
      days.push(i);
    } else if (!DATE_JOINERS.has(tokens[i]!.word)) break;
  }
  return days;
}

function isDay(token: Token | undefined): boolean {
  return token?.value !== undefined && !token.unit && Number.isInteger(token.value) && token.value >= 1 && token.value <= 31;
}

function isYear(token: Token | undefined): boolean {
  return token?.value !== undefined && !token.unit && token.word === "" && Number.isInteger(token.value) && token.value >= 1900 && token.value <= 2199;
}

function whatFollows(tokens: Token[], i: number): { noun: string; after: string; written: string } {
  let at = i + 1;
  while (PASSED_OVER.has(tokens[at]?.word ?? "")) at++;
  const { word = "", written = "" } = tokens[at] ?? {};
  return { noun: word.length > 3 ? word.replace(/s$/, "") : word, after: tokens[at + 1]?.word ?? "", written };
}

/** Keeps 1.2 × 1,000 from coming out a hair away from 1,200. */
function round(value: number): number {
  return Number(value.toFixed(4));
}
