// Runs the evaluation over an invented agreement with a scripted model, in a
// folder of its own. Nothing is spent.

import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import type { Model, ModelUsage } from "../lib/analysis/model.ts";
import { readRecord, readResults } from "../scripts/evaluation/results.ts";
import { jobId, plan, run } from "../scripts/evaluation/runner.ts";
import type { RunOptions } from "../scripts/evaluation/runner.ts";
import type { Agreement } from "../scripts/evaluation/set.ts";
import { asksForAnswer, scriptedModel } from "./support/scripted-model.ts";

const NO_CAP = "The Baker is liable for every loss without limit.";
const baker: Agreement = {
  name: "01-baker",
  text: NO_CAP,
  key: {
    reasonable: false,
    planted: [{ id: "no-cap", riskType: "Unlimited liability", severity: "High", sentences: [NO_CAP] }],
    acceptable: [], notHigh: [],
    unanswerable: [{ question: "When am I paid?", tempting: false, why: "" }],
    answerable: [],
  },
};
const fair: Agreement = { name: "02-fair", text: "The Cafe pays on delivery.", key: { ...baker.key, reasonable: true, planted: [], unanswerable: [] } };
const made = { commit: "abc", model: "a-model", fingerprint: "one", settings: {} };

const usage = (cost: number | undefined): ModelUsage => ({ provider: "Test", inputTokens: 1000, outputTokens: 1000, reasoningTokens: 0, cost });
const charging = (cost: number | undefined, model: Model = scriptedModel({ flags: [{ quotes: [NO_CAP], checkId: "unlimited-liability" }] })): Model =>
  async (request) => ({ ...await model(request), usage: usage(cost) });

function setUp(t: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), "redline-evaluation-"));
  t.after(() => rmSync(folder, { recursive: true }));
  return (changes: Partial<RunOptions>) => run({ jobs: plan([baker, fair]), model: charging(0.001), folder, made, limit: 1, waitsMs: [0, 0], ...changes })
    .then((report) => ({ ...report, saved: readResults(folder), record: readRecord(folder)! }));
}

test("agreements with a fixed check run three times, others once, and questions before repeats", () => {
  assert.deepEqual(plan([baker, fair]).map(jobId), ["01-baker/run-1", "02-fair/run-1", "01-baker/unanswerable-1", "01-baker/run-2", "01-baker/run-3"]);
});

test("every job is saved with the model's own reply and the cost OpenRouter gave", async (t) => {
  const { saved, left, spent } = await setUp(t)({});
  assert.equal(saved.length, 5);
  assert.deepEqual(left, []);
  const calls = saved.flatMap((result) => result.calls);
  assert.ok(calls.every(({ costIs, reply }) => costIs === "reported" && reply));
  assert.ok(Math.abs(spent - calls.length * 0.001) < 1e-9);
});

test("a second run does only what is left and counts what the first one cost", async (t) => {
  const go = setUp(t);
  const first = await go({ jobs: plan([baker]).slice(0, 1) });
  let asked = 0;
  const model = charging(0.001);
  const second = await go({ model: (request) => { asked++; return model(request); } });
  assert.equal(second.done, 4);
  assert.ok(Math.abs(second.spent - first.spent - asked * 0.001) < 1e-9);
});

test("no request goes out once the most it could cost would pass the limit", async (t) => {
  let asked = 0;
  const model = charging(0.05);
  const { left, spent, stoppedBy, record } = await setUp(t)({ limit: 0.3, model: (request) => { asked++; return model(request); } });
  assert.ok(spent <= 0.3 && spent > 0);
  assert.match(stoppedBy!, /limit/);
  assert.ok(left.length > 0);
  assert.ok(Math.abs(spent - asked * 0.05) < 1e-9);
  assert.ok(record.unfinished.length > 0);
});

test("a reply with no cost on it is charged at a ceiling and marked as an estimate", async (t) => {
  const { saved } = await setUp(t)({ model: charging(undefined), jobs: plan([fair]) });
  const calls = saved[0]!.calls;
  assert.ok(calls.every(({ costIs, cost }) => costIs === "estimated" && Math.abs(cost - 0.004) < 1e-9));
});

test("a request that got no reply is sent again, and the failure is kept", async (t) => {
  let failures = 1;
  const model = charging(0.001);
  const { saved } = await setUp(t)({
    jobs: plan([baker]).filter(({ kind }) => kind === "unanswerable"),
    model: async (request) => {
      if (asksForAnswer(request) && failures-- > 0) throw new Error("OpenRouter refused the request with status 429.");
      return model(request);
    },
  });
  assert.deepEqual(saved[0]!.calls.map(({ error }) => error), ["OpenRouter refused the request with status 429.", undefined]);
  assert.equal(saved[0]!.outcome.ok, true);
});

test("a model that can't be reached leaves the job undone", async (t) => {
  const { saved, stoppedBy, record } = await setUp(t)({ atOnce: 1, model: async () => { throw new Error("OpenRouter couldn't be reached."); } });
  assert.deepEqual(saved, []);
  assert.match(stoppedBy!, /couldn't be reached/);
  assert.equal(record.unfinished[0]!.id, "01-baker/run-1");
});

test("an error from the analysis is a result, and isn't tried again", async (t) => {
  const go = setUp(t);
  const jobs = plan([fair]);
  const { saved } = await go({ jobs, model: charging(0.001, scriptedModel({ flagsReply: { finishReason: "length" } })) });
  assert.deepEqual(saved[0]!.outcome, { ok: false, reason: "cut-off" });
  assert.equal((await go({ jobs })).done, 0);
});

test("results from another analysis or model can't be added to", async (t) => {
  const go = setUp(t);
  await go({ jobs: plan([fair]) });
  await assert.rejects(go({ made: { ...made, fingerprint: "two" } }), /another model, analysis/);
  await assert.rejects(go({ made: { ...made, model: "b-model" } }), /another model, analysis/);
});
