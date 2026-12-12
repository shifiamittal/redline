/**
 * Puts documents through the real analysis and the real model, and prints what a
 * person would be shown beside what the model sent. It costs money.
 *
 *   npm run smoke                         both fixture contracts
 *   npm run smoke -- path/to/document.txt
 *
 * A .json file of the same name may list planted clauses to look for. Invented
 * documents only: the text goes to the AI provider.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { analyse } from "../lib/analysis/analyse.ts";
import { connectModel } from "../lib/analysis/model.ts";
import type { Model, ModelReply } from "../lib/analysis/model.ts";
import { SEVERITIES, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import type { Severity } from "../lib/analysis/red-lines.ts";
import { createSourceCheck } from "../lib/analysis/source-check.ts";
import { MAX_DOCUMENT_LENGTH, TOO_LONG } from "../lib/analysis/types.ts";
import type { Flag, SourceSentence } from "../lib/analysis/types.ts";

type Planted = { id: string; severity: Severity; sentences: string[] };
type SentFlag = { checkId: string; claim: string; quotes: string[] };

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

  /** The app never sees a dropped claim, so replies are kept on their way past. */
  const replies: ModelReply[] = [];
  let modelError = "";
  const watched: Model = async (request) => {
    try {
      const reply = await model(request);
      replies.push(reply);
      return reply;
    } catch (error) {
      modelError = (error as Error).message;
      throw error;
    }
  };

  const started = performance.now();
  const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, watched);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);

  console.log(`\n${path}\n${text.length} characters, ${seconds} seconds`);
  for (const { usage, finishReason } of replies) {
    spent += usage?.cost ?? 0;
    const cost = usage?.cost === undefined ? "unknown" : `$${usage.cost.toFixed(6)}`;
    console.log(`Served by ${usage?.provider ?? "unknown"}, finished with "${finishReason}"`);
    console.log(`${usage?.inputTokens ?? "?"} tokens in, ${usage?.outputTokens ?? "?"} out (${usage?.reasoningTokens ?? "?"} of them reasoning), cost ${cost}`);
  }
  if (!outcome.ok) stop(`No result: ${outcome.reason}. ${modelError}`);

  const { flags, droppedClaims, noSeriousRisks } = outcome.analysis;
  const findSentence = createSourceCheck(text);

  for (const [i, flag] of flags.entries()) {
    console.log(`\n${i + 1}. ${flag.severity.toUpperCase()}, ${flag.checkId} [${flag.gist}]\n   ${flag.claim}`);
    if (flag.notCovered) console.log(`   Not covered: ${flag.notCovered}`);
    if (flag.dependsOn) console.log(`   Depends on: ${flag.dependsOn}`);
    for (const source of flag.sources) console.log(`   > ${source.text.replace(/\s+/g, " ")}`);
  }

  const sent = replies.flatMap((reply): SentFlag[] => JSON.parse(reply.text).flags);
  for (const { checkId, claim, quotes } of sent) {
    const bad = quotes.filter((quote) => !findSentence(quote));
    if (quotes.length > 0 && bad.length === 0) continue;
    console.log(`\nDROPPED (${checkId}): ${claim}`);
    if (quotes.length === 0) console.log("   no sentence was quoted");
    for (const quote of bad) console.log(`   not a whole sentence in the document: ${JSON.stringify(quote)}`);
  }

  const bySeverity = SEVERITIES.map((severity) => `${flags.filter((flag) => flag.severity === severity).length} ${severity}`);
  console.log(`\nFlags: ${sent.length} from the model, ${flags.length} passed the source check (${bySeverity.join(", ")}).`);
  console.log(`Dropped claims: ${droppedClaims}. Says "no serious risks": ${noSeriousRisks ? "yes" : "no"}.`);

  const answersPath = path.replace(/\.txt$/, ".json");
  if (answersPath === path || !existsSync(answersPath)) return;
  const planted: Planted[] = JSON.parse(readFileSync(answersPath, "utf8")).planted;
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
}

function quotes(flag: Flag, place: SourceSentence): boolean {
  return flag.sources.some((source) => place.start < source.end && source.start < place.end);
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
