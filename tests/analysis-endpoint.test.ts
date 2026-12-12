import assert from "node:assert/strict";
import { describe, mock, test } from "node:test";
import { handleAnalysisRequest } from "../lib/analysis/endpoint.ts";
import type { Model } from "../lib/analysis/model.ts";
import { MAX_DOCUMENT_LENGTH } from "../lib/analysis/types.ts";
import { FIXED_CHECKS, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { readFixture } from "./support/fixtures.ts";
import { scriptedModel } from "./support/scripted-model.ts";

const { text, planted } = readFixture("adhesion-contract");
const freelanceAgreement = "yes";
const sentence = planted[0]!.sentences[0]!;
const answering = (quote: string) => scriptedModel({ flags: [{ checkId: "unlimited-liability", quotes: [quote] }] });
const mustNotBeAsked: Model = async () => assert.fail("the model should not have been asked");

async function post(body: unknown, model: Model | null, env = {}, options: { timeoutMs?: number } = {}) {
  const request = new Request("http://localhost/api/analysis", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const response = await handleAnalysisRequest(request, { env, model: () => model, ...options });
  assert.equal(response.headers.get("cache-control"), "no-store");
  return { status: response.status, body: await response.text() };
}

describe("asking for an analysis", () => {
  test("returns flags whose sentences were found", async () => {
    const { status, body } = await post({ text, freelanceAgreement }, answering(sentence));
    assert.equal(status, 200);
    assert.equal(JSON.parse(body).flags[0].sources[0].text, sentence);
  });

  test("never sends on a sentence that wasn't found, nor the claim made from it", async () => {
    const { status, body } = await post({ text, freelanceAgreement }, answering(sentence.replace("no upper", "an upper")));
    assert.equal(status, 200);
    const { flags, droppedClaims, noSeriousRisks } = JSON.parse(body);
    assert.deepEqual({ flags, droppedClaims, noSeriousRisks }, { flags: [], droppedClaims: "serious", noSeriousRisks: false });
    // Nothing to say which check it came under, or what it said.
    assert.ok(!body.includes("A claim.") && !body.includes("A gist") && !body.includes("an upper"));
  });

  test("runs the fixed checks and the starter red lines", async () => {
    const { body } = await post({ text, freelanceAgreement }, answering(sentence));
    assert.deepEqual(
      JSON.parse(body).checks.map((check: { id: string }) => check.id),
      [...FIXED_CHECKS, ...STARTER_RED_LINES].map((check) => check.id),
    );
  });

  test("is refused before anything is read when the person isn't let in", async () => {
    const { status, body } = await post("not even JSON", mustNotBeAsked, { VERCEL: "1" });
    assert.equal(status, 503);
    assert.equal(JSON.parse(body).error.code, "accounts-not-configured");
  });

  test("says so when no model is connected", async () => {
    const { status, body } = await post({ text, freelanceAgreement }, null);
    assert.equal(status, 503);
    assert.equal(JSON.parse(body).error.code, "not-connected");
  });

  const refused: [string, unknown, number][] = [
    ["not JSON", `{"text": "${sentence}`, 400],
    ["null", null, 400],
    ["no text", { freelanceAgreement }, 400],
    ["blank text", { text: " \n ", freelanceAgreement }, 400],
    ["text that isn't text", { text: [sentence], freelanceAgreement }, 400],
    ["no answer about the document type", { text }, 400],
    ["an unclear answer about the document type", { text, freelanceAgreement: true }, 400],
    ["a document over the limit", { freelanceAgreement, text: "a ".repeat(MAX_DOCUMENT_LENGTH / 2 + 1) }, 413],
    ["a body far over the limit", { text: "a".repeat(MAX_DOCUMENT_LENGTH * 7) }, 413],
  ];
  for (const [name, body, status] of refused) {
    test(`refuses ${name}`, async () => assert.equal((await post(body, mustNotBeAsked)).status, status));
  }

  test("accepts a document exactly at the limit, whatever its characters", async () => {
    const longest = "\u0001".repeat(MAX_DOCUMENT_LENGTH - 1) + "a";
    assert.equal((await post({ text: longest, freelanceAgreement }, answering(sentence))).status, 200);
  });
});

test("gives up on time however many times the model is asked", async () => {
  // Each reply comes well inside the limit, and together they don't.
  const slow: Model = async (request) => {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 60);
      request.signal!.addEventListener("abort", () => { clearTimeout(timer); reject(new Error("stopped")); });
    });
    return answering(sentence)(request);
  };
  assert.equal((await post({ text, freelanceAgreement }, slow)).status, 200);
  const { status, body } = await post({ text, freelanceAgreement }, slow, {}, { timeoutMs: 90 });
  assert.equal(status, 502);
  assert.equal(JSON.parse(body).error.code, "failed");
});

test("a failure never repeats or logs the document", async () => {
  const written: unknown[] = [];
  const methods = ["log", "info", "warn", "error", "debug"] as const;
  const spies = methods.map((method) => mock.method(console, method, (...args: unknown[]) => written.push(args)));
  const replies = [];
  try {
    replies.push(await post(`{"text": ${sentence}`, mustNotBeAsked));
    replies.push(await post({ text, freelanceAgreement }, async () => { throw new Error(sentence); }));
    replies.push(await post({ text, freelanceAgreement }, scriptedModel({ flagsReply: { text: sentence } })));
    replies.push(await post({ text, freelanceAgreement }, scriptedModel({ summaryReply: { text: sentence } })));
    replies.push(await post({ text, freelanceAgreement }, scriptedModel({ flags: [{ quotes: [sentence] }], offersReply: { text: sentence } })));
    replies.push(await post({ text, freelanceAgreement }, scriptedModel({ flags: [{ quotes: [sentence] }], flagsReply: { finishReason: "length" } })));
  } finally {
    for (const spy of spies) spy.mock.restore();
  }
  assert.deepEqual(replies.map(({ status }) => status), [400, 502, 502, 502, 502, 502]);
  for (const { body } of replies) assert.ok(!body.includes(sentence.slice(0, 20)));
  assert.ok(!written.some((entry) => String(entry).includes(sentence.slice(0, 20))));
});
