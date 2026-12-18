/**
 * Puts the invented agreement on the landing page through the real analysis and
 * the real model, and stores what came back. The page shows the stored result,
 * so no visitor causes a model call. It costs money.
 *
 *   npm run sample
 *
 * Read every claim against its sentence before committing the result. If one is
 * wrong, run it again and say so. Never edit the stored result by hand.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { analyse } from "../lib/analysis/analyse.ts";
import { isAnalysisOf } from "../lib/analysis/check-analysis.ts";
import { connectModel } from "../lib/analysis/model.ts";
import type { Model } from "../lib/analysis/model.ts";
import { STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";

const file = (name: string) => fileURLToPath(new URL(`../sample/${name}`, import.meta.url));

const model = connectModel() ?? stop("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local first.");
let spent = 0;
const counted: Model = async (request) => {
  const reply = await model(request);
  spent += reply.usage?.cost ?? 0;
  return reply;
};

const text = readFileSync(file("agreement.txt"), "utf8").trim();
const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, counted);
console.log(`Spent $${spent.toFixed(6)}.`);
if (!outcome.ok) stop(`No result: ${outcome.reason}. The stored sample hasn't changed.`);

const { analysis } = outcome;
const stored = JSON.stringify({ madeOn: new Date().toISOString().slice(0, 10), text, analysis }, null, 2);
if (!isAnalysisOf(text, JSON.parse(stored).analysis)) stop("The result failed its own check. The stored sample hasn't changed.");
writeFileSync(file("result.json"), `${stored}\n`);

for (const { severity, checkId, gist, claim, notCovered, dependsOn, sources, counterOffer } of analysis.flags) {
  console.log(`\n${severity}, ${checkId} [${gist}]\n   ${[claim, notCovered, dependsOn].filter(Boolean).join(" ")}`);
  for (const source of sources) console.log(`   > ${source.text}`);
  console.log(`   Suggested wording: ${counterOffer}`);
}
console.log("\nSummary");
for (const { claim, sources } of analysis.summary.points) {
  console.log(`\n   ${claim}`);
  for (const source of sources) console.log(`   > ${source.text}`);
}
console.log(`\n${analysis.flags.length} flags and ${analysis.summary.points.length} summary points. Flags left out: ${analysis.droppedClaims}. Summary points left out: ${analysis.summary.someDropped ? "yes" : "no"}.`);

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
