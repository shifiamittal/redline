/**
 * Puts one document through the real analysis and the real model, and prints what
 * a person would be shown beside what the model sent. It costs money.
 *
 *   npm run smoke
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
import { createSourceCheck } from "../lib/analysis/source-check.ts";
import { MAX_DOCUMENT_LENGTH, TOO_LONG } from "../lib/analysis/types.ts";

type Planted = { id: string; severity: string; sentences: string[] };
type SentFlag = { claim: string; quotes: string[] };

const path = process.argv[2] ?? fileURLToPath(new URL("../tests/fixtures/adhesion-contract.txt", import.meta.url));

const model = connectModel() ?? stop("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local first.");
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
const outcome = await analyse({ text }, watched);
const seconds = ((performance.now() - started) / 1000).toFixed(1);

console.log(`${path}\n${text.length} characters, ${seconds} seconds`);
for (const { usage, finishReason } of replies) {
  const cost = usage?.cost === undefined ? "unknown" : `$${usage.cost.toFixed(6)}`;
  console.log(`Served by ${usage?.provider ?? "unknown"}, finished with "${finishReason}"`);
  console.log(`${usage?.inputTokens ?? "?"} tokens in, ${usage?.outputTokens ?? "?"} out (${usage?.reasoningTokens ?? "?"} of them reasoning), cost ${cost}`);
}
if (!outcome.ok) stop(`No result: ${outcome.reason}. ${modelError}`);

const { flags, claimsDropped } = outcome.analysis;
const findSentence = createSourceCheck(text);

for (const [i, flag] of flags.entries()) {
  console.log(`\n${i + 1}. ${flag.claim}`);
  for (const source of flag.sources) console.log(`   > ${source.text.replace(/\s+/g, " ")}`);
}

const sent = replies.flatMap((reply): SentFlag[] => JSON.parse(reply.text).flags);
for (const { claim, quotes } of sent) {
  const bad = quotes.filter((quote) => !findSentence(quote));
  if (quotes.length > 0 && bad.length === 0) continue;
  console.log(`\nDROPPED: ${claim}`);
  if (quotes.length === 0) console.log("   no sentence was quoted");
  for (const quote of bad) console.log(`   not a whole sentence in the document: ${JSON.stringify(quote)}`);
}

console.log(`\nFlags: ${sent.length} from the model, ${flags.length} passed the source check. Claims dropped: ${claimsDropped ? "yes" : "no"}.`);

const answersPath = path.replace(/\.txt$/, ".json");
if (answersPath !== path && existsSync(answersPath)) {
  const planted: Planted[] = JSON.parse(readFileSync(answersPath, "utf8")).planted;
  const shown = flags.flatMap((flag) => flag.sources);
  let found = 0;
  for (const { id, severity, sentences } of planted) {
    const quoted = sentences.filter((sentence) => {
      const place = findSentence(sentence) ?? stop(`The answer file quotes a sentence that isn't in the document: ${sentence}`);
      return shown.some((source) => place.start < source.end && source.start < place.end);
    }).length;
    if (quoted > 0) found++;
    console.log(`   ${quoted > 0 ? "found " : "MISSED"} ${id} (${severity}), ${quoted} of ${sentences.length} sentences quoted`);
  }
  console.log(`Planted clauses: ${found} of ${planted.length} found.`);
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
