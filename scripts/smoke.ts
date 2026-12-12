/**
 * Puts documents through the real analysis and the real model, and prints what a
 * person would be shown beside what the model sent. It costs money.
 *
 *   npm run smoke                         both fixture contracts
 *   npm run smoke -- path/to/document.txt
 *
 * A .json file of the same name may list planted clauses to look for, and
 * questions the document does and doesn't answer. Invented documents only: the
 * text goes to the AI provider.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { analyse } from "../lib/analysis/analyse.ts";
import { answerQuestion } from "../lib/analysis/answer.ts";
import { faultIn } from "../lib/analysis/counter-offer.ts";
import { unsupportedFigures } from "../lib/analysis/figure-check.ts";
import { connectModel } from "../lib/analysis/model.ts";
import type { Model, ModelReply } from "../lib/analysis/model.ts";
import { SEVERITIES, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import type { Severity } from "../lib/analysis/red-lines.ts";
import { createSourceCheck, findEvery } from "../lib/analysis/source-check.ts";
import { MAX_DOCUMENT_LENGTH, TOO_LONG } from "../lib/analysis/types.ts";
import type { Answer, Flag, SourceSentence } from "../lib/analysis/types.ts";

type Planted = { id: string; severity: Severity; sentences: string[] };
type AnswerFile = { planted: Planted[]; answerable?: string[]; unanswerable?: string[] };
type Sent = { checkId?: string; claim: string; quotes: string[]; definitions?: string[] };

const fixture = (name: string) => fileURLToPath(new URL(`../tests/fixtures/${name}.txt`, import.meta.url));
const named = process.argv.slice(2);
const paths = named.length > 0 ? named : [fixture("adhesion-contract"), fixture("clean-contract")];

const model = connectModel() ?? stop("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local first.");
let spent = 0;
for (const path of paths) await check(path);
console.log(`\nSpent $${spent.toFixed(6)}.`);

async function check(path: string): Promise<void> {
  if (!existsSync(path)) stop(`There is no file at ${path}.`);
  const text = readFileSync(path, "utf8");
  if (text.length > MAX_DOCUMENT_LENGTH) stop(TOO_LONG);

  const { replies, watched, error } = watch();
  const started = performance.now();
  const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, watched);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);

  console.log(`\n${path}\n${text.length} characters, ${seconds} seconds`);
  for (const { usage, finishReason } of replies) {
    const cost = usage?.cost === undefined ? "unknown" : `$${usage.cost.toFixed(6)}`;
    console.log(`Served by ${usage?.provider ?? "unknown"}, finished with "${finishReason}"`);
    console.log(`${usage?.inputTokens ?? "?"} tokens in, ${usage?.outputTokens ?? "?"} out (${usage?.reasoningTokens ?? "?"} of them reasoning), cost ${cost}`);
  }
  const sent = replies.map(read);
  for (const { wording } of sent.flatMap(({ offers = [] }) => offers)) {
    const fault = faultIn(wording, text);
    if (fault) console.log(`\nREFUSED COUNTER-OFFER: ${wording}\n   ${fault}`);
  }
  if (!outcome.ok) stop(`No result: ${outcome.reason}. ${error()}`);

  const { summary, flags, droppedClaims, noSeriousRisks } = outcome.analysis;
  const findSentence = createSourceCheck(text);
  const sentPoints = sent.flatMap(({ points = [] }) => points).map((point) => ({ ...point, quotes: [...point.quotes, ...point.definitions ?? []] }));
  const sentFlags = sent.flatMap(({ flags = [] }) => flags);

  console.log("\nSUMMARY");
  for (const [i, point] of summary.points.entries()) {
    console.log(`\n${i + 1}. ${point.claim}`);
    printSources(point.sources);
  }
  printDropped(sentPoints, findSentence);
  for (const { claim, quotes } of sentPoints) {
    const sources = findEvery(findSentence, quotes)?.map((source) => source.text);
    const missing = sources ? unsupportedFigures(claim, sources) : [];
    if (missing.length === 0) continue;
    console.log(`\nDROPPED: ${claim}\n   not in its own sentences: ${missing.join(", ")}`);
    for (const source of sources!) console.log(`   | ${source.replace(/\s+/g, " ")}`);
  }
  console.log(`\nSummary points: ${sentPoints.length} from the model, ${summary.points.length} passed both checks, ${sentPoints.length - summary.points.length} dropped.`);

  console.log("\nFLAGS");
  for (const [i, flag] of flags.entries()) {
    console.log(`\n${i + 1}. ${flag.severity.toUpperCase()}, ${flag.checkId} [${flag.gist}]\n   ${flag.claim}`);
    if (flag.notCovered) console.log(`   Not covered: ${flag.notCovered}`);
    if (flag.dependsOn) console.log(`   Depends on: ${flag.dependsOn}`);
    printSources(flag.sources);
    console.log(`   COUNTER-OFFER: ${flag.counterOffer}`);
  }
  printDropped(sentFlags, findSentence);

  const bySeverity = SEVERITIES.map((severity) => `${flags.filter((flag) => flag.severity === severity).length} ${severity}`);
  console.log(`\nFlags: ${sentFlags.length} from the model, ${flags.length} passed the source check (${bySeverity.join(", ")}).`);
  console.log(`Dropped flags: ${droppedClaims}. Says "no serious risks": ${noSeriousRisks ? "yes" : "no"}.`);

  const answersPath = path.replace(/\.txt$/, ".json");
  if (answersPath === path || !existsSync(answersPath)) return;
  const { planted, answerable = [], unanswerable = [] }: AnswerFile = JSON.parse(readFileSync(answersPath, "utf8"));
  let found = 0;
  let right = 0;
  for (const { id, severity, sentences } of planted) {
    const places = sentences.map((sentence) =>
      findSentence(sentence) ?? stop(`The answer file quotes a sentence that isn't in the document: ${sentence}`));
    // Flags come worst first, so the first is the severity a person sees for the clause.
    const about = flags.filter((flag) => places.some((place) => quotes(flag, place)));
    const quoted = places.filter((place) => about.some((flag) => quotes(flag, place))).length;
    const given = about[0]?.severity;
    if (given) found++;
    if (given === severity) right++;
    const verdict = !given ? "MISSED" : given === severity ? "right" : "WRONG LEVEL";
    const under = about.map((flag) => `${flag.severity} under ${flag.checkId}`).join(", ") || "no flag";
    console.log(`   ${verdict}: ${id}, expected ${severity}, got ${under}. ${quoted} of ${sentences.length} sentences quoted`);
  }
  console.log(`Planted clauses: ${found} of ${planted.length} found, ${right} with the expected severity.`);

  console.log("\nQUESTIONS");
  let wrong = 0;
  for (const question of answerable) if (!(await ask(text, question, "answered", findSentence))) wrong++;
  for (const question of unanswerable) if (!(await ask(text, question, "not-answered", findSentence))) wrong++;
  console.log(`\nQuestions: ${answerable.length + unanswerable.length} asked, ${wrong} with the wrong outcome.`);
}

/** Prints what a person would be told, and returns whether it was the expected outcome. */
async function ask(text: string, question: string, expected: Answer["outcome"], findSentence: (quote: string) => SourceSentence | null): Promise<boolean> {
  const { replies, watched, error } = watch();
  const result = await answerQuestion({ text, question }, watched);
  if (!result.ok) {
    console.log(`\nWRONG: ${question}\n   no answer: ${result.reason}. ${error()}`);
    return false;
  }
  const { answer } = result;
  const partly = answer.outcome === "answered" && answer.partial ? ", in part" : "";
  console.log(`\n${answer.outcome === expected ? "right" : "WRONG"}: ${question}\n   ${answer.outcome}${partly}`);
  if (answer.outcome === "answered") {
    for (const { claim, sources } of answer.claims) {
      console.log(`   ${claim}`);
      printSources(sources);
    }
  }
  if (answer.outcome === "unbacked") {
    const { coverage, claims = [] } = read(replies[0]!);
    console.log(`   the model said "${coverage}", with ${claims.length} claims`);
    for (const { claim, quotes, definitions = [] } of claims) {
      console.log(`   claim: ${claim}`);
      const found: string[] = [];
      for (const quote of [...quotes, ...definitions]) {
        const source = findSentence(quote);
        if (source) found.push(source.text);
        console.log(`   ${source ? ">" : "not a whole sentence in the document:"} ${quote.replace(/\s+/g, " ")}`);
      }
      const missing = unsupportedFigures(claim, found);
      if (missing.length > 0) console.log(`   not in its own sentences: ${missing.join(", ")}`);
    }
  }
  return answer.outcome === expected;
}

/** The app never sees a dropped claim, so replies are kept on their way past. */
function watch(): { replies: ModelReply[]; watched: Model; error: () => string } {
  const replies: ModelReply[] = [];
  let message = "";
  const watched: Model = async (request) => {
    try {
      const reply = await model(request);
      replies.push(reply);
      spent += reply.usage?.cost ?? 0;
      return reply;
    } catch (error) {
      message = (error as Error).message;
      throw error;
    }
  };
  return { replies, watched, error: () => message };
}

/** A reply that isn't JSON has nothing to print. */
function read(reply: ModelReply): { coverage?: string; claims?: Sent[]; points?: Sent[]; flags?: Sent[]; offers?: { wording: string }[] } {
  try {
    return JSON.parse(reply.text) ?? {};
  } catch {
    return {};
  }
}

function printSources(sources: SourceSentence[]): void {
  for (const source of sources) console.log(`   > ${source.text.replace(/\s+/g, " ")}`);
}

function printDropped(sent: Sent[], findSentence: (quote: string) => SourceSentence | null): void {
  for (const { checkId, claim, quotes } of sent) {
    const bad = quotes.filter((quote) => !findSentence(quote));
    if (quotes.length > 0 && bad.length === 0) continue;
    console.log(`\nDROPPED${checkId ? ` (${checkId})` : ""}: ${claim}`);
    if (quotes.length === 0) console.log("   no sentence was quoted");
    for (const quote of bad) console.log(`   not a whole sentence in the document: ${JSON.stringify(quote)}`);
  }
}

function quotes(flag: Flag, place: SourceSentence): boolean {
  return flag.sources.some((source) => place.start < source.end && source.start < place.end);
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
