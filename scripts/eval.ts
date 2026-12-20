/**
 * Measures Redline on every set of test documents with an answer key, the same
 * way for each: recall, groundedness and clean documents. See PRD.md, "How we
 * measure it". The sets are listed in scripts/evaluation/sets.ts.
 *
 *   npm run eval                         run every set through the real model
 *   npm run eval -- freelance            run only the sets named
 *   npm run eval -- --saved              measure the newest saved run of each, for nothing
 *   npm run eval -- --saved freelance
 *
 * Running every set costs about five cents. Each run is saved in eval-runs/.
 * --saved sends nothing to the model and writes nothing.
 */
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { connectModel } from "../lib/analysis/model.ts";
import { compareRuns, describeRun, newestSaved, runDocuments, saveRun } from "./evaluation/measure.ts";
import type { MeasuredRun } from "./evaluation/measure.ts";
import { SETS } from "./evaluation/sets.ts";
import type { TestSet } from "./evaluation/sets.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const { values, positionals } = parseArgs({ options: { saved: { type: "boolean" } }, allowPositionals: true });
const unknown = positionals.filter((name) => !SETS.some((set) => set.name === name));
if (unknown.length > 0) stop(`There is no set called ${unknown.join(" or ")}. The sets are ${SETS.map(({ name }) => name).join(", ")}.`);
const sets = SETS.filter(({ name }) => positionals.length === 0 || positionals.includes(name));

const measured: { set: TestSet; run: MeasuredRun; path: string }[] = [];
for (const set of sets) {
  const done = values.saved ? newestSaved(root, set) : await runNow(set);
  if (done) measured.push({ set, ...done });
  else console.log(`${set.title}: no saved run yet.\n`);
}
for (const { set, run, path } of measured) console.log(`\n${describeRun(run, set)}\n${values.saved ? "Read from" : "Saved as"} ${path}\n`);
if (measured.length > 0) console.log(`ALL SETS\n\n${compareRuns(measured)}\n`);

async function runNow(set: TestSet): Promise<{ path: string; run: MeasuredRun }> {
  const model = connectModel() ?? stop("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local first.");
  console.log(`${set.title}`);
  const startedAt = new Date().toISOString();
  const changed = git("status", "--porcelain", "--", "lib/analysis", set.folder) ? ", with changes that aren't committed" : "";
  const made = { set: set.name, startedAt, commit: git("rev-parse", "HEAD") + changed, model: process.env.OPENROUTER_MODEL!.trim() };
  const run = { ...made, ...await runDocuments(set.read(join(root, set.folder)), model, (line) => console.log(`  ${line}`)) };
  return { path: `${saveRun(join(root, "eval-runs"), run, set).slice(root.length)}.txt and .json`, run };
}

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
