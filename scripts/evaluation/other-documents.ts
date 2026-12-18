import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "../../lib/analysis/analyse.ts";
import type { AnalysisOutcome } from "../../lib/analysis/analyse.ts";
import type { Model } from "../../lib/analysis/model.ts";
import { STARTER_RED_LINES } from "../../lib/analysis/red-lines.ts";
import type { Severity } from "../../lib/analysis/red-lines.ts";
import { createSourceCheck, createWholeSentenceFinder } from "../../lib/analysis/source-check.ts";
import type { SourceSentence } from "../../lib/analysis/types.ts";

/*
 * Nine documents written outside this project that aren't freelance agreements,
 * with their planted clauses. A side check: the freelance agreements decide whether
 * Redline is good enough. What is counted, and why, is in PRD.md under "How we measure it" and
 * in evaluation/README.md.
 */

/** The check that each of these documents' types should come under, or null for a type PRD.md doesn't name. */
export const CHECK_FOR_TYPE: Record<string, string | null> = {
  "arbitration-and-class-action-waiver": "private-arbitration",
  "unilateral-modification": "client-changes-terms",
  "non-compete": "non-compete",
  "auto-renewal": "renewal-or-exit-fee",
  indemnification: "unlimited-liability",
  "limitation-of-liability": null,
  "fee-escalators-and-late-fees": null,
};

/** Characters a model tends to retype instead of copying. */
export const CHARACTER_CLASSES: Record<string, RegExp> = {
  "curly quote or apostrophe": /[\u2018\u2019\u201c\u201d]/,
  "non-breaking space": /\u00a0/,
  "fi or fl ligature": /[\ufb01\ufb02]/,
  "em dash": /\u2014/,
  "two spaces in a row": / {2}/,
};

export type Planted = { id: string; clauseType: string; sourceSentence: string };
export type OtherDocument = { id: string; text: string; benign: boolean; planted: Planted[]; harmless: string[] };

type Manifest = { documents: { id: string; document: string; sidecar: string; benign: boolean; unusualButHarmless: string[] }[] };

/** `folder` is the one that holds manifest.json. The paths in it are relative to there. */
export function readOtherDocuments(folder: string): OtherDocument[] {
  const read = (path: string) => readFileSync(join(folder, path), "utf8");
  return (JSON.parse(read("manifest.json")) as Manifest).documents.map(({ id, document, sidecar, benign, unusualButHarmless }) => {
    const planted = (JSON.parse(read(sidecar)) as { plantedClauses: Planted[] }).plantedClauses;
    for (const { clauseType } of planted) if (!(clauseType in CHECK_FOR_TYPE)) throw new Error(`No mapping for the type "${clauseType}".`);
    return { id, text: read(document), benign, planted, harmless: unusualButHarmless };
  });
}

/** A flag a person would have been shown. `matched` are the planted clauses it overlaps, whatever their type. */
export type ShownFlag = { document: string; checkId: string; severity: Severity; gist: string; claim: string; quotes: string[]; matched: string[] };
/** A flag as the model sent it, before any check. `grounded` means every quote is in the document, character for character. */
export type ReturnedFlag = { document: string; checkId: string; severity: string; costsPerson: boolean; quotes: string[]; grounded: boolean; matched: string[] };
export type PlantedResult = {
  document: string; id: string; clauseType: string; sentence: string;
  inScope: boolean; found: boolean; rightType: boolean;
  /** The model quoted it, but no flag on it was shown. */
  sentButNotShown: boolean;
  characters: string[];
};
export type Scored = { document: string; benign: boolean; shown: ShownFlag[]; returned: ReturnedFlag[]; planted: PlantedResult[] };
export type LeftOut = { document: string; because: string };

type Place = { start: number; end: number };
const overlap = (a: Place, b: Place) => a.start < b.end && b.start < a.end;

/** `reply` is the model's own list of risks, as text. */
export function scoreDocument({ id, text, benign, planted }: OtherDocument, outcome: AnalysisOutcome & { ok: true }, reply: string): Scored {
  const places = planted.map(({ id: clause, sourceSentence }) => {
    const start = text.indexOf(sourceSentence);
    if (start < 0) throw new Error(`${id} ${clause} isn't in its document.`);
    return { clause, start, end: start + sourceSentence.length };
  });
  const matchedBy = (sources: Place[]) => places.filter((place) => sources.some((source) => overlap(place, source))).map(({ clause }) => clause);

  const findSentence = createSourceCheck(text);
  const findWhole = createWholeSentenceFinder(text);
  const sent = (JSON.parse(reply) as { flags: { checkId: string; severity: string; costsPerson: boolean; quotes: string[] }[] }).flags;
  const returned = sent.map(({ checkId, severity, costsPerson, quotes }): ReturnedFlag => ({
    document: id, checkId, severity, costsPerson, quotes,
    grounded: quotes.length > 0 && quotes.every((quote) => quote.trim() !== "" && text.includes(quote)),
    matched: matchedBy(quotes.map((quote) => findSentence(quote) ?? findWhole(quote)).filter((found): found is SourceSentence => found !== null)),
  }));
  const shown = outcome.analysis.flags.map(({ checkId, severity, gist, claim, sources }): ShownFlag => ({
    document: id, checkId, severity, gist, claim, quotes: sources.map((source) => source.text), matched: matchedBy(sources),
  }));

  return {
    document: id, benign, shown, returned,
    planted: planted.map(({ id: clause, clauseType, sourceSentence }) => {
      const check = CHECK_FOR_TYPE[clauseType]!;
      const flags = shown.filter(({ matched }) => matched.includes(clause));
      return {
        document: id, id: clause, clauseType, sentence: sourceSentence,
        inScope: check !== null,
        found: flags.length > 0,
        rightType: check !== null && flags.some(({ checkId }) => checkId === check),
        sentButNotShown: flags.length === 0 && returned.some(({ matched }) => matched.includes(clause)),
        characters: Object.entries(CHARACTER_CLASSES).filter(([, pattern]) => pattern.test(sourceSentence)).map(([name]) => name),
      };
    }),
  };
}

export type OtherDocumentsRun = { startedAt: string; commit: string; model: string; cost: number | null; scored: Scored[]; leftOut: LeftOut[] };

/**
 * Puts each document through the analysis the way scripts/smoke.ts does, one at
 * a time and with no second try. A document with no result is left out, never
 * counted as a miss.
 */
export async function runOtherDocuments(documents: OtherDocument[], model: Model, say: (line: string) => void = () => {}): Promise<Pick<OtherDocumentsRun, "scored" | "leftOut" | "cost">> {
  const scored: Scored[] = [];
  const leftOut: LeftOut[] = [];
  let cost: number | null = 0;
  for (const document of documents) {
    let risks: string | undefined;
    let error: string | undefined;
    const watched: Model = async (request) => {
      try {
        const reply = await model(request);
        if (request.schema.name === "contract_risks") risks = reply.text;
        // One unknown cost makes the total unknown, so it is never understated.
        cost = cost === null || reply.usage?.cost === undefined ? null : cost + reply.usage.cost;
        return reply;
      } catch (thrown) {
        // The first failure is the cause. Any after it are requests it stopped.
        error ??= (thrown as Error).message;
        cost = null;
        throw thrown;
      }
    };
    const outcome = await analyse({ text: document.text, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, watched);
    if (outcome.ok) {
      const result = scoreDocument(document, outcome, risks!);
      scored.push(result);
      say(`${document.id}: ${result.shown.length} flags`);
    } else {
      leftOut.push({ document: document.id, because: error ? `${outcome.reason}: ${error}` : outcome.reason });
      say(`${document.id}: left out (${leftOut.at(-1)!.because})`);
    }
  }
  return { scored, leftOut, cost };
}

export function rate(count: number, of: number): string {
  return `${count}/${of} (${of === 0 ? "nothing to count" : `${((100 * count) / of).toFixed(1)}%`})`;
}

const countOf = <T>(list: T[], test: (item: T) => boolean) => rate(list.filter(test).length, list.length);

export function describeRun({ startedAt, commit, model, cost, scored, leftOut }: OtherDocumentsRun): string {
  const planted = scored.flatMap((document) => document.planted);
  const inScope = planted.filter((clause) => clause.inScope);
  const shown = scored.flatMap((document) => document.shown);
  const returned = scored.flatMap((document) => document.returned);
  const clean = scored.filter(({ benign }) => benign);
  const isFound = ({ found }: PlantedResult) => found;
  const types = Object.entries(CHECK_FOR_TYPE);
  const ofType = (type: string) => planted.filter(({ clauseType }) => clauseType === type);
  const quoted = (quotes: string[]) => quotes.map((quote) => `    | ${quote}`);

  return [
    `Other documents run, started ${startedAt}`,
    `Model ${model}, commit ${commit}`,
    cost === null ? "Cost: not known, because some requests didn't report one" : `Cost: $${cost.toFixed(4)}`,
    "",
    `Documents: ${scored.length} scored, ${leftOut.length} left out of every count because the analysis gave no result`,
    ...leftOut.map(({ document, because }) => `  ${document}: ${because}`),
    "",
    "A side check: these aren't freelance agreements. A model wrote them, so these numbers are an upper bound and never a promise to a reader.",
    "",
    "RECALL (planted clauses of the types PRD.md says Redline flags)",
    `Found: ${countOf(inScope, isFound)}`,
    `Found, and under the right type: ${countOf(inScope, ({ rightType }) => rightType)}`,
    ...types.filter(([, check]) => check).map(([type, check]) =>
      `  ${type} -> ${check}: found ${countOf(ofType(type), isFound)}, right type ${countOf(ofType(type), ({ rightType }) => rightType)}`),
    "",
    "Recall by the characters in the planted sentence",
    `  none of those below: ${countOf(inScope.filter(({ characters }) => characters.length === 0), isFound)}`,
    `  at least one of them: ${countOf(inScope.filter(({ characters }) => characters.length > 0), isFound)}`,
    ...Object.keys(CHARACTER_CLASSES).map((name) => `    ${name}: ${countOf(inScope.filter(({ characters }) => characters.includes(name)), isFound)}`),
    "",
    "Out of scope, never counted as misses",
    ...types.filter(([, check]) => !check).map(([type]) => `  ${type}: ${ofType(type).length} planted, ${ofType(type).filter(isFound).length} flagged anyway`),
    "",
    "GROUNDEDNESS (every flag the model returned, before Redline's own check)",
    `Every quote in the document character for character: ${countOf(returned, ({ grounded }) => grounded)}`,
    `Shown to the reader after Redline's checks: ${shown.length} flags`,
    "",
    "CLEAN DOCUMENTS (should come back with no flags)",
    `Came back with no flags: ${countOf(clean, (document) => document.shown.length === 0)}`,
    `Flags on them: ${clean.reduce((sum, document) => sum + document.shown.length, 0)}`,
    ...clean.map((document) => `  ${document.document}: ${document.shown.length}${document.shown.length ? ` (${document.shown.map(({ severity }) => severity).join(", ")})` : ""}`),
    "",
    "MISSED, IN SCOPE",
    ...inScope.filter(({ found }) => !found).flatMap(({ document, id, clauseType, sentButNotShown, sentence }) => [
      `  ${document} ${id}, ${clauseType}${sentButNotShown ? ". The model quoted it, but no flag on it was shown." : ""}`, ...quoted([sentence])]),
    "",
    "FOUND UNDER ANOTHER TYPE",
    ...inScope.filter(({ found, rightType }) => found && !rightType).map(({ document, id, clauseType }) =>
      `  ${document} ${id}, ${clauseType}: shown as ${shown.filter((flag) => flag.document === document && flag.matched.includes(id)).map(({ checkId }) => checkId).join(", ")}`),
    "",
    "EVERY FLAG SHOWN",
    ...shown.flatMap(({ document, checkId, severity, claim, quotes, matched }) => [
      `  ${document}, ${checkId}, ${severity}, ${matched.length ? `matched ${matched.join(", ")}` : "matched no planted clause"}`, `    ${claim}`, ...quoted(quotes)]),
    "",
    "RETURNED BY THE MODEL WITH A QUOTE THAT ISN'T CHARACTER FOR CHARACTER",
    ...returned.filter(({ grounded }) => !grounded).flatMap(({ document, checkId, severity, quotes, matched }) => [
      `  ${document}, ${checkId}, ${severity}, ${matched.length ? `matched ${matched.join(", ")}` : "matched no planted clause"}`, ...quoted(quotes)]),
    "",
  ].join("\n");
}

/** Saves a run as NAME.txt and NAME.json, named for when it started, and never over another run. */
export function saveRun(folder: string, run: OtherDocumentsRun): string {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, run.startedAt.replace(/:/g, "-").replace(/\.\d+Z$/, "Z"));
  writeFileSync(`${path}.json`, `${JSON.stringify(run, null, 2)}\n`, { flag: "wx" });
  writeFileSync(`${path}.txt`, describeRun(run), { flag: "wx" });
  return path;
}
