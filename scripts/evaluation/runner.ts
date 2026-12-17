import { join } from "node:path";
import { analyse } from "../../lib/analysis/analyse.ts";
import { answerQuestion } from "../../lib/analysis/answer.ts";
import type { Model, ModelRequest, ModelUsage } from "../../lib/analysis/model.ts";
import { MAX_REPLY_TOKENS } from "../../lib/analysis/open-router.ts";
import { isFixedCheck, STARTER_RED_LINES } from "../../lib/analysis/red-lines.ts";
import { callsIn, idOf, readRecord, readResults, totalCost, writeJson } from "./results.ts";
import type { Call, Result, RunRecord } from "./results.ts";
import { checkFor } from "./set.ts";
import type { Agreement } from "./set.ts";

export type Job =
  | { kind: "analysis"; agreement: Agreement; run: number }
  | { kind: "answerable" | "unanswerable"; agreement: Agreement; number: number; question: string };

/** How many times an agreement that is repeated is analysed. The rest are analysed once. */
const RUNS_OF_REPEATED = 3;
const hasFixedCheck = ({ key }: Agreement) => key.planted.some(({ riskType }) => isFixedCheck(checkFor(riskType)));

/**
 * Every job, most useful first in case the money runs out: each agreement once,
 * then each question once, then the repeats.
 */
export function plan(agreements: Agreement[], isRepeated = hasFixedCheck): Job[] {
  const first = agreements.map((agreement): Job => ({ kind: "analysis", agreement, run: 1 }));
  const questions = agreements.flatMap((agreement) => (["unanswerable", "answerable"] as const).flatMap((kind) =>
    agreement.key[kind].map(({ question }, i): Job => ({ kind, agreement, number: i + 1, question }))));
  const repeated = agreements.filter(isRepeated);
  const repeats = Array.from({ length: RUNS_OF_REPEATED - 1 }, (_, i) => i + 2)
    .flatMap((run) => repeated.map((agreement): Job => ({ kind: "analysis", agreement, run })));
  return [...first, ...questions, ...repeats];
}

export function jobId(job: Job): string {
  return `${job.agreement.name}/${job.kind === "analysis" ? `run-${job.run}` : `${job.kind}-${job.number}`}`;
}

/** US dollars for one token, several times the dearest price listed for the model on the day this was written. */
const CEILING = { input: 1 / 1_000_000, output: 3 / 1_000_000 };

/** The most a request could cost: at least one token for every two characters sent, and the longest reply allowed. */
function mostFor(request: ModelRequest): number {
  const characters = JSON.stringify(request.schema).length + request.messages.reduce((sum, { content }) => sum + content.length, 0);
  return (characters / 2) * CEILING.input + MAX_REPLY_TOKENS * CEILING.output;
}

function costOf(usage: ModelUsage | undefined, request: ModelRequest): Pick<Call, "cost" | "costIs"> {
  if (usage?.cost !== undefined) return { cost: usage.cost, costIs: "reported" };
  if (usage?.inputTokens === undefined || usage.outputTokens === undefined) return { cost: mostFor(request), costIs: "estimated" };
  return { cost: usage.inputTokens * CEILING.input + usage.outputTokens * CEILING.output, costIs: "estimated" };
}

/** Holds back the most each open request could cost, so requests made together can't pass the limit between them. */
class Budget {
  spent: number;
  held = 0;
  readonly limit: number;
  constructor(limit: number, spent: number) {
    this.limit = limit;
    this.spent = spent;
  }
  hold(most: number): boolean {
    if (this.spent + this.held + most > this.limit) return false;
    this.held += most;
    return true;
  }
  settle(most: number, cost: number): void {
    this.held -= most;
    this.spent += cost;
  }
}

/** How long to wait before each new try after a request that got no reply. */
const WAITS_MS = [5_000, 20_000];

export type RunOptions = {
  jobs: Job[];
  model: Model;
  folder: string;
  /** What this run is made with. Results already in the folder must have been made with the same. */
  made: Omit<RunRecord, "startedAt" | "unfinished">;
  /** In US dollars, for everything in the folder and not only this run. */
  limit: number;
  atOnce?: number;
  waitsMs?: number[];
  say?: (line: string) => void;
};

export type RunReport = { done: number; left: string[]; spent: number; stoppedBy: string | null };

/**
 * Does every job that has no result yet, and saves each result as it arrives. A
 * job that stops for money, or because the model can't be reached, is left
 * undone and what it cost is kept. Anything the analysis itself calls an error
 * is a result like any other, and is never tried again.
 */
export async function run({ jobs, model, folder, made, limit, atOnce = 3, waitsMs = WAITS_MS, say = () => {} }: RunOptions): Promise<RunReport> {
  const earlier = readRecord(folder);
  if (earlier && (earlier.model !== made.model || earlier.fingerprint !== made.fingerprint)) {
    throw new Error("The saved results were made with another model, analysis, agreement or answer key. Move them away before starting again.");
  }
  const record: RunRecord = earlier ?? { startedAt: new Date().toISOString(), ...made, unfinished: [] };
  const recordPath = join(folder, "run.json");
  writeJson(recordPath, record);

  const saved = readResults(folder);
  const have = new Set(saved.map(idOf));
  const budget = new Budget(limit, totalCost(callsIn(saved, record)));
  const waiting = jobs.filter((job) => !have.has(jobId(job)));
  let stoppedBy: string | null = null;
  let done = 0;

  const work = async () => {
    for (let job = waiting.shift(); job; job = stoppedBy ? undefined : waiting.shift()) {
      const id = jobId(job);
      const { watched, calls, gaveUp } = watch(model, budget, waitsMs);
      const startedAt = new Date().toISOString();
      const started = performance.now();
      const outcome = await ask(job, watched);
      if (gaveUp()) {
        stoppedBy ??= gaveUp();
        record.unfinished.push({ id, because: gaveUp()!, calls });
        writeJson(recordPath, record);
        say(`${id}: not finished. ${gaveUp()}`);
        return;
      }
      const common = { agreement: job.agreement.name, startedAt, seconds: secondsSince(started), calls };
      const result = (job.kind === "analysis"
        ? { kind: job.kind, run: job.run, ...common, outcome }
        : { kind: job.kind, number: job.number, question: job.question, ...common, outcome }) as Result;
      writeJson(join(folder, `${id}.json`), result);
      done++;
      say(`${id}: ${describe(result)}, $${totalCost(calls).toFixed(4)}, $${budget.spent.toFixed(4)} so far`);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));

  const finished = new Set(readResults(folder).map(idOf));
  return { done, left: jobs.map(jobId).filter((id) => !finished.has(id)), spent: budget.spent, stoppedBy };
}

function ask(job: Job, model: Model) {
  const { text } = job.agreement;
  return job.kind === "analysis"
    ? analyse({ text, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, model)
    : answerQuestion({ text, question: job.question }, model);
}

/**
 * The model with its replies, costs and failures written down on the way past.
 * Only a request that got no reply is sent again. One that ran out of time is
 * not, because a person using the app would have been shown an error.
 */
function watch(model: Model, budget: Budget, waitsMs: number[]): { watched: Model; calls: Call[]; gaveUp: () => string | null } {
  const calls: Call[] = [];
  let reason: string | null = null;
  const watched: Model = async (request) => {
    for (let tries = 0; ; tries++) {
      const most = mostFor(request);
      if (reason || !budget.hold(most)) throw new Error(reason ??= "The spending limit was reached.");
      const started = performance.now();
      const asked = request.schema.name;
      try {
        const reply = await model(request);
        const paid = costOf(reply.usage, request);
        budget.settle(most, paid.cost);
        calls.push({ asked, seconds: secondsSince(started), ...paid, finishReason: reply.finishReason, ...(reply.usage && { usage: reply.usage }), reply: reply.text });
        return reply;
      } catch (error) {
        const { message } = error as Error;
        // A refused request isn't charged for. Any other may have been.
        const cost = /refused the request with status/.test(message) ? 0 : most;
        budget.settle(most, cost);
        calls.push({ asked, seconds: secondsSince(started), cost, costIs: "estimated", error: message });
        if (request.signal?.aborted || /took longer than/.test(message)) throw error;
        const wait = waitsMs[tries];
        if (wait === undefined) {
          reason ??= `The model couldn't be reached after ${tries + 1} tries: ${message}`;
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, wait));
        if (request.signal?.aborted) throw error;
      }
    }
  };
  return { watched, calls, gaveUp: () => reason };
}

function describe(result: Result): string {
  if (!result.outcome.ok) return `error (${result.outcome.reason})`;
  return "analysis" in result.outcome ? `${result.outcome.analysis.flags.length} flags` : result.outcome.answer.outcome;
}

function secondsSince(started: number): number {
  return Math.round(performance.now() - started) / 1000;
}
