/**
 * Runs the evaluation set through the real analysis and the real model, and
 * scores it against PRD.md, "What good looks like". It costs money, so it does
 * nothing until it is given a limit.
 *
 *   npm run evaluate                        what a run would do, and what is done
 *   npm run evaluate -- --spend 1.20        run, up to $1.20 in total
 *   npm run evaluate -- --spend 1.20 --only 01
 *   npm run evaluate -- --report            write the report again, for nothing
 *
 * --follow-up NAME uses the follow-up set instead, and keeps its results under
 * that name. See evaluation/follow-up/README.md. --again NAME repeats the main
 * set's analyses, without its questions, to see whether a change made them worse.
 * Either way --report prints a summary and writes nothing.
 *
 * --other-documents, which is what npm run eval passes, runs the documents that
 * aren't freelance agreements once instead, and saves the run in eval-runs/. It needs no limit: it costs about a cent.
 *
 * Every result is saved as it arrives. Running it again does only what is left,
 * and the limit counts what earlier runs cost.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { connectModel } from "../lib/analysis/model.ts";
import { MAX_REPLY_TOKENS } from "../lib/analysis/open-router.ts";
import { STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { describeRun, readOtherDocuments, runOtherDocuments, saveRun } from "./evaluation/other-documents.ts";
import { describeRuns } from "./evaluation/summary.ts";
import { writeReport } from "./evaluation/report.ts";
import { callsIn, idOf, readRecord, readResults, totalCost } from "./evaluation/results.ts";
import { jobId, plan, run } from "./evaluation/runner.ts";
import { fingerprint, readAgreements } from "./evaluation/set.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const { values } = parseArgs({ options: { spend: { type: "string" }, only: { type: "string" }, report: { type: "boolean" }, "follow-up": { type: "string" }, again: { type: "string" }, "other-documents": { type: "boolean" } } });
if (values["other-documents"]) {
  await otherDocuments();
  process.exit();
}
const followUp = values["follow-up"];
const name = followUp ?? values.again;
if (name !== undefined && !/^[a-z0-9-]+$/.test(name)) stop("--follow-up and --again need a name for the results, in small letters.");
const set = followUp ? "evaluation/follow-up" : "evaluation";
const folder = `${root}${set}/${followUp ? `results/${name}` : name ? `again/${name}` : "results"}`;
const measured = ["lib/analysis", `${set}/agreements`];

const agreements = readAgreements(`${root}${set}/agreements`);
const planned = followUp ? plan(agreements, () => true) : plan(agreements);
const all = name ? planned.filter(({ kind }) => kind === "analysis") : planned;
const jobs = all.filter((job) => !values.only || job.agreement.name.startsWith(values.only));

if (values.report && name) {
  console.log(describeRuns(readResults(folder), agreements));
} else if (values.report) {
  writeReport({ root, folder, agreements, jobs: all.map(jobId) });
} else if (values.spend === undefined) {
  const results = readResults(folder);
  const have = new Set(results.map(idOf));
  const analyses = jobs.filter(({ kind }) => kind === "analysis").length;
  console.log(`${analyses} analyses and ${jobs.length - analyses} questions, ${jobs.filter((job) => have.has(jobId(job))).length} of them done.`);
  console.log(`Spent so far: $${totalCost(callsIn(results, readRecord(folder))).toFixed(4)}.`);
  console.log("Running the rest costs money. To start, give a limit in US dollars: npm run evaluate -- --spend 1.20");
} else {
  const limit = Number(values.spend);
  if (!(limit > 0)) stop("--spend needs an amount in US dollars, such as 1.20.");
  const model = connectModel() ?? stop("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local first.");
  if (git("status", "--porcelain", "--", ...measured)) stop("The analysis or the evaluation set has changes that aren't committed, so the results couldn't be traced to a commit.");

  const { done, left, spent, stoppedBy } = await run({
    jobs, model, folder, limit, say: console.log,
    made: {
      commit: git("rev-parse", "HEAD"),
      model: process.env.OPENROUTER_MODEL!.trim(),
      fingerprint: fingerprint(measured.map((path) => root + path)),
      settings: { provider: "fireworks, no fallback", reasoningEffort: "low", temperature: 0, output: "JSON schema, strict", maxReplyTokens: MAX_REPLY_TOKENS, redLines: STARTER_RED_LINES.map(({ id }) => id) },
    },
  });
  console.log(`\n${done} done, ${left.length} left. Spent $${spent.toFixed(4)} in total.`);
  if (stoppedBy) console.log(`Stopped early: ${stoppedBy}`);
}

async function otherDocuments(): Promise<void> {
  const model = connectModel() ?? stop("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local first.");
  const startedAt = new Date().toISOString();
  const changed = git("status", "--porcelain", "--", "lib/analysis", "evaluation/other-documents") ? ", with changes that aren't committed" : "";
  const made = { startedAt, commit: git("rev-parse", "HEAD") + changed, model: process.env.OPENROUTER_MODEL!.trim() };
  const done = { ...made, ...await runOtherDocuments(readOtherDocuments(`${root}evaluation/other-documents/corpus`), model, console.log) };
  const path = saveRun(`${root}eval-runs`, done);
  console.log(`\n${describeRun(done)}\nSaved as ${path}.txt and .json`);
}

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
