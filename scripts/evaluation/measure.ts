import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "../../lib/analysis/analyse.ts";
import type { Model } from "../../lib/analysis/model.ts";
import { STARTER_RED_LINES } from "../../lib/analysis/red-lines.ts";
import type { Severity } from "../../lib/analysis/red-lines.ts";
import { createSourceCheck, createWholeSentenceFinder } from "../../lib/analysis/source-check.ts";
import type { Flag, SourceSentence } from "../../lib/analysis/types.ts";
import { readRecord, readResults } from "./results.ts";
import { CHECK_FOR_TYPE } from "./sets.ts";
import type { TestDocument, TestSet } from "./sets.ts";

/*
 * Recall, groundedness and clean documents, counted the same way for every set.
 * What is counted, and why, is in PRD.md under "How we measure it" and in
 * evaluation/README.md.
 */

/** Characters a model tends to retype instead of copying. */
export const CHARACTER_CLASSES: Record<string, RegExp> = {
  "curly quote or apostrophe": /[\u2018\u2019\u201c\u201d]/,
  "non-breaking space": /\u00a0/,
  "fi or fl ligature": /[\ufb01\ufb02]/,
  "em dash": /\u2014/,
  "two spaces in a row": / {2}/,
};

/** A flag a person would have been shown. `matched` are the planted clauses it overlaps, whatever their type. */
export type ShownFlag = { document: string; checkId: string; severity: Severity; gist: string; claim: string; quotes: string[]; matched: string[] };
/** A flag as the model sent it, before any check. `grounded` means every quote is in the document, character for character. */
export type ReturnedFlag = { document: string; checkId: string; severity: string; costsPerson: boolean; quotes: string[]; grounded: boolean; matched: string[] };
export type PlantedResult = {
  document: string; id: string; clauseType: string;
  /** The check it should come under. Runs saved before 20 December 2026 don't have it. */
  check?: string | null;
  /** Its sentences, one to a line. */
  sentence: string;
  inScope: boolean; found: boolean; rightType: boolean;
  /** The model quoted it, but no flag on it was shown. */
  sentButNotShown: boolean;
  characters: string[];
};
export type Scored = { document: string; benign: boolean; shown: ShownFlag[]; returned: ReturnedFlag[]; planted: PlantedResult[] };
export type LeftOut = { document: string; because: string };

type Place = { start: number; end: number };
const overlap = (a: Place, b: Place) => a.start < b.end && b.start < a.end;

/** `flags` are the ones a person would be shown. `reply` is the model's own list of risks, as text. */
export function scoreDocument({ id, text, planted }: TestDocument, flags: Flag[], reply: string): Scored {
  const places = planted.flatMap(({ id: clause, sentences }) => sentences.map((sentence) => {
    const start = text.indexOf(sentence);
    if (start < 0) throw new Error(`${id} ${clause} isn't in its document.`);
    return { clause, start, end: start + sentence.length };
  }));
  const matchedBy = (sources: Place[]) => [...new Set(places.filter((place) => sources.some((source) => overlap(place, source))).map(({ clause }) => clause))];

  const findSentence = createSourceCheck(text);
  const findWhole = createWholeSentenceFinder(text);
  const sent = (JSON.parse(reply) as { flags: { checkId: string; severity: string; costsPerson: boolean; quotes: string[] }[] }).flags;
  const returned = sent.map(({ checkId, severity, costsPerson, quotes }): ReturnedFlag => ({
    document: id, checkId, severity, costsPerson, quotes,
    grounded: quotes.length > 0 && quotes.every((quote) => quote.trim() !== "" && text.includes(quote)),
    matched: matchedBy(quotes.map((quote) => findSentence(quote) ?? findWhole(quote)).filter((found): found is SourceSentence => found !== null)),
  }));
  const shown = flags.map(({ checkId, severity, gist, claim, sources }): ShownFlag => ({
    document: id, checkId, severity, gist, claim, quotes: sources.map((source) => source.text), matched: matchedBy(sources),
  }));

  return {
    document: id, benign: planted.length === 0, shown, returned,
    planted: planted.map(({ id: clause, clauseType, check, sentences }) => {
      const about = shown.filter(({ matched }) => matched.includes(clause));
      return {
        document: id, id: clause, clauseType, check, sentence: sentences.join("\n"),
        inScope: check !== null,
        found: about.length > 0,
        rightType: check !== null && about.some(({ checkId }) => checkId === check),
        sentButNotShown: about.length === 0 && returned.some(({ matched }) => matched.includes(clause)),
        characters: Object.entries(CHARACTER_CLASSES).filter(([, pattern]) => sentences.some((sentence) => pattern.test(sentence))).map(([name]) => name),
      };
    }),
  };
}

export type MeasuredRun = {
  /** Which set it was. Runs saved before 20 December 2026 don't say, and are all of other-documents. */
  set?: string;
  startedAt: string; commit: string; model: string; cost: number | null; scored: Scored[]; leftOut: LeftOut[];
};

/**
 * Puts each document through the analysis the way scripts/smoke.ts does, once
 * and with no second try. A document with no result is left out, never counted
 * as a miss.
 */
export async function runDocuments(documents: TestDocument[], model: Model, say: (line: string) => void = () => {}, atOnce = 3): Promise<Pick<MeasuredRun, "scored" | "leftOut" | "cost">> {
  const results = new Map<string, Scored | LeftOut>();
  let cost: number | null = 0;
  const waiting = [...documents];
  const work = async () => {
    for (let document = waiting.shift(); document; document = waiting.shift()) {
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
        const result = scoreDocument(document, outcome.analysis.flags, risks!);
        results.set(document.id, result);
        say(`${document.id}: ${result.shown.length} flags`);
      } else {
        const because = error ? `${outcome.reason}: ${error}` : outcome.reason;
        results.set(document.id, { document: document.id, because });
        say(`${document.id}: left out (${because})`);
      }
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));
  return { ...inOrder(documents, results), cost };
}

function inOrder(documents: TestDocument[], results: Map<string, Scored | LeftOut>): Pick<MeasuredRun, "scored" | "leftOut"> {
  const all = documents.map(({ id }) => results.get(id) ?? { document: id, because: "it isn't in this run" });
  return { scored: all.filter((result) => "shown" in result), leftOut: all.filter((result) => "because" in result) };
}

/** Measures a folder of results saved by npm run evaluate, using the first run of each document. */
export function measureEvaluateRun(set: TestSet, documents: TestDocument[], folder: string): MeasuredRun {
  const { startedAt, commit, model } = readRecord(folder)!;
  const results = new Map<string, Scored | LeftOut>();
  let cost = 0;
  for (const result of readResults(folder)) {
    const document = documents.find(({ id }) => id === result.agreement);
    if (result.kind !== "analysis" || result.run !== 1 || !document) continue;
    cost += result.calls.reduce((sum, call) => sum + call.cost, 0);
    const reply = result.calls.findLast(({ asked, reply }) => asked === "contract_risks" && reply)?.reply;
    results.set(document.id, result.outcome.ok ? scoreDocument(document, result.outcome.analysis.flags, reply!) : { document: document.id, because: result.outcome.reason });
  }
  return { set: set.name, startedAt, commit, model, cost, ...inOrder(documents, results) };
}

/** The newest saved run of a set, from npm run eval or npm run evaluate, and where it is. */
export function newestSaved(root: string, set: TestSet): { path: string; run: MeasuredRun } | null {
  const evalRuns = join(root, "eval-runs");
  const saved = (existsSync(evalRuns) ? readdirSync(evalRuns) : []).filter((file) => file.endsWith(".json")).map((file) => {
    const run = JSON.parse(readFileSync(join(evalRuns, file), "utf8")) as MeasuredRun;
    return { path: `eval-runs/${file}`, startedAt: run.startedAt, set: run.set ?? "other-documents", read: () => run };
  });
  const parent = set.evaluateRuns;
  const evaluated = (parent && existsSync(join(root, parent)) ? readdirSync(join(root, parent)) : []).flatMap((name) => {
    const path = `${parent}/${name}`;
    const record = readRecord(join(root, path));
    // A run that only asked questions has no flags to measure.
    const hasFlags = readResults(join(root, path)).some(({ kind }) => kind === "analysis");
    return record && hasFlags ? [{ path, startedAt: record.startedAt, set: set.name, read: () => measureEvaluateRun(set, set.read(join(root, set.folder)), join(root, path)) }] : [];
  });
  const [newest] = [...saved, ...evaluated].filter((run) => run.set === set.name).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return newest ? { path: newest.path, run: newest.read() } : null;
}

export function rate(count: number, of: number): string {
  return `${count}/${of} (${of === 0 ? "nothing to count" : `${((100 * count) / of).toFixed(1)}%`})`;
}

const countOf = <T>(list: T[], test: (item: T) => boolean) => rate(list.filter(test).length, list.length);

export function describeRun({ startedAt, commit, model, cost, scored, leftOut }: MeasuredRun, set: TestSet): string {
  const planted = scored.flatMap((document) => document.planted);
  const inScope = planted.filter((clause) => clause.inScope);
  const shown = scored.flatMap((document) => document.shown);
  const returned = scored.flatMap((document) => document.returned);
  const clean = scored.filter(({ benign }) => benign);
  const isFound = ({ found }: PlantedResult) => found;
  // The types with a mapping first, in its order, then any others in the order the keys give them.
  const types = [...new Set([...Object.keys(CHECK_FOR_TYPE), ...planted.map(({ clauseType }) => clauseType)])]
    .flatMap((type): [string, string | null][] => {
      const clause = planted.find(({ clauseType }) => clauseType === type);
      return clause ? [[type, clause.check === undefined ? CHECK_FOR_TYPE[type]! : clause.check]] : [];
    });
  const ofType = (type: string) => planted.filter(({ clauseType }) => clauseType === type);
  const quoted = (quotes: string[]) => quotes.map((quote) => `    | ${quote}`);

  return [
    `${set.title} run, started ${startedAt}`,
    `Model ${model}, commit ${commit}`,
    cost === null ? "Cost: not known, because some requests didn't report one" : `Cost: $${cost.toFixed(4)}`,
    "",
    `Documents: ${scored.length} scored, ${leftOut.length} left out of every count because the analysis gave no result`,
    ...leftOut.map(({ document, because }) => `  ${document}: ${because}`),
    "",
    set.limit,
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
    `CLEAN DOCUMENTS (${set.cleanShould})`,
    `Came back with no flags: ${countOf(clean, (document) => document.shown.length === 0)}`,
    `Flags on them: ${clean.reduce((sum, document) => sum + document.shown.length, 0)}`,
    ...clean.map((document) => `  ${document.document}: ${document.shown.length}${document.shown.length ? ` (${document.shown.map(({ severity }) => severity).join(", ")})` : ""}`),
    "",
    "MISSED, IN SCOPE",
    ...inScope.filter(({ found }) => !found).flatMap(({ document, id, clauseType, sentButNotShown, sentence }) => [
      `  ${document} ${id}, ${clauseType}${sentButNotShown ? ". The model quoted it, but no flag on it was shown." : ""}`, ...quoted(sentence.split("\n"))]),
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

/** Saves a run as NAME.txt and NAME.json, named for when it started and its set, and never over another run. */
export function saveRun(folder: string, run: MeasuredRun, set: TestSet): string {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, `${run.startedAt.replace(/:/g, "-").replace(/\.\d+Z$/, "Z")}-${set.name}`);
  writeFileSync(`${path}.json`, `${JSON.stringify(run, null, 2)}\n`, { flag: "wx" });
  writeFileSync(`${path}.txt`, describeRun(run, set), { flag: "wx" });
  return path;
}

/** The measures of several runs side by side, as a Markdown table. */
export function compareRuns(runs: { set: TestSet; run: MeasuredRun }[]): string {
  const row = (name: string, cell: (run: MeasuredRun) => string) => `| ${[name, ...runs.map(({ run }) => cell(run))].join(" | ")} |`;
  const inScope = ({ scored }: MeasuredRun) => scored.flatMap(({ planted }) => planted).filter((clause) => clause.inScope);
  const count = <T>(list: T[], test: (item: T) => boolean) => `${list.filter(test).length}/${list.length}`;
  const clean = ({ scored }: MeasuredRun) => scored.filter(({ benign }) => benign);
  return [
    `| Measure | ${runs.map(({ set }) => set.title).join(" | ")} |`,
    `|${"---|".repeat(runs.length + 1)}`,
    row("Documents measured", ({ scored }) => String(scored.length)),
    row("Recall", (run) => count(inScope(run), ({ found }) => found)),
    row("Found under the right type", (run) => count(inScope(run), ({ rightType }) => rightType)),
    row("Groundedness", ({ scored }) => count(scored.flatMap(({ returned }) => returned), ({ grounded }) => grounded)),
    row("Flags on clean documents", (run) => `${clean(run).flatMap(({ shown }) => shown).length} on ${clean(run).length}`),
    row("Clean documents with no flags", (run) => count(clean(run), ({ shown }) => shown.length === 0)),
    row("Documents left out, with no result", ({ leftOut }) => String(leftOut.length)),
  ].join("\n");
}
