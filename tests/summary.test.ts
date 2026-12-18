import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import { handleAnalysisRequest } from "../lib/analysis/endpoint.ts";
import type { Model, ModelReply, ModelRequest } from "../lib/analysis/model.ts";
import { STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { requestAnalysis } from "../lib/analysis/request-analysis.ts";
import type { Analysis } from "../lib/analysis/types.ts";
import { readFixture } from "./support/fixtures.ts";
import { asksForSummary, flagsText, pointsText, scriptedModel } from "./support/scripted-model.ts";
import type { ModelPoint } from "./support/scripted-model.ts";

const { text, planted } = readFixture("adhesion-contract");
const sentencesOf = (id: string) => planted.find((risk) => risk.id === id)!.sentences;
const PAY = "The monthly fee is 2,400 pounds.";
const WORK = "The Freelancer will design and build web page templates for the Client's customer projects.";
const [LATE, NEVER] = sentencesOf("payment-depends-on-client-being-paid") as [string, string];
const LIABILITY = sentencesOf("unlimited-liability")[0]!;
const BEGINS = "This Agreement begins on the Start Date and has a first term of six months.";
const START_DATE = '"Start Date" means 16 March 2026.';
const INVENTED = "The Client may keep the Freelancer's laptop.";

const run = (model: Model, document = text) =>
  analyse({ text: document, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, model);

async function analysisOf(model: Model, document = text): Promise<Analysis> {
  const outcome = await run(model, document);
  assert.ok(outcome.ok);
  return outcome.analysis;
}

const summaryOf = async (...points: Partial<ModelPoint>[]) => (await analysisOf(scriptedModel({ points }))).summary;

describe("a summary point whose sentences are in the document", () => {
  test("comes back with the document's own words and where they are", async () => {
    const start = text.indexOf(PAY);
    assert.deepEqual(await summaryOf({ quotes: [PAY], claim: " You are paid 2,400 pounds a month. " }), {
      points: [{ claim: "You are paid 2,400 pounds a month.", sources: [{ start, end: start + PAY.length, text: PAY }] }],
      someDropped: false,
    });
  });

  test("can rest on several sentences, and points keep the order they were given in", async () => {
    const { points } = await summaryOf({ quotes: [WORK] }, { quotes: [LATE, NEVER] }, { quotes: [PAY] });
    assert.deepEqual(points.map(({ sources }) => sources.map((source) => source.text)), [[WORK], [LATE, NEVER], [PAY]]);
  });

  test("shows the sentence that sets a date it gives, beside the one that only names it", async () => {
    const { points } = await summaryOf({ quotes: [BEGINS], definitions: [START_DATE] });
    assert.deepEqual(points[0]?.sources.map((source) => source.text), [BEGINS, START_DATE]);
  });

  test("shows the document's line breaks when the model wrote spaces", async () => {
    const wrapped = PAY.replace("fee is", "fee\nis");
    const { summary } = await analysisOf(scriptedModel({ points: [{ quotes: [PAY] }] }), text.replace(PAY, wrapped));
    assert.equal(summary.points[0]?.sources[0]?.text, wrapped);
  });
});

describe("a summary point that can't be backed word for word is dropped whole", () => {
  const cases: Record<string, string[]> = {
    "a sentence that isn't in the document": [INVENTED],
    "a figure changed": [PAY.replace("2,400", "2,500")],
    "a word changed": [LATE.replace("after", "before")],
    "the start cut off": ["there is no upper limit on the amount the Freelancer may have to pay."],
    "the end cut off": ["The Client will pay each invoice within 14 days"],
    "no quotes": [],
    "a blank quote": [" "],
    "one good quote and one altered": [LATE, NEVER.replace("no obligation", "an obligation")],
    "one good quote and one empty": [PAY, ""],
  };
  for (const [name, quotes] of Object.entries(cases)) {
    test(name, async () => {
      assert.deepEqual(await summaryOf({ claim: "Secret.", quotes }, { claim: "Good.", quotes: [WORK] }), {
        points: [{ claim: "Good.", sources: [{ start: text.indexOf(WORK), end: text.indexOf(WORK) + WORK.length, text: WORK }] }],
        someDropped: true,
      });
    });
  }

  test("because the sentence that sets a date it gives was altered, or is all it quotes", async () => {
    const altered = START_DATE.replace("16", "17");
    assert.deepEqual(await summaryOf({ quotes: [BEGINS], definitions: [altered] }), { points: [], someDropped: true });
    assert.deepEqual(await summaryOf({ quotes: [], definitions: [START_DATE] }), { points: [], someDropped: true });
  });

  test("and never reaches the browser, nor does anything about it", async () => {
    const request = new Request("http://localhost/api/analysis", { method: "POST", body: JSON.stringify({ text, freelanceAgreement: "yes" }) });
    const model = scriptedModel({ points: [{ claim: "Secret point.", quotes: [INVENTED] }, { claim: "Good.", quotes: [PAY] }] });
    const response = await handleAnalysisRequest(request, { env: {}, model: () => model });
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(body).summary.points.map((point: { claim: string }) => point.claim), ["Good."]);
    assert.ok(!body.includes("Secret") && !body.includes("laptop"));
  });
});

describe("the summary and the flags don't change each other", () => {
  const verdict = ({ flags, droppedClaims, noSeriousRisks, checks }: Analysis) => ({ flags, droppedClaims, noSeriousRisks, checks });
  const flagSets = [
    [],
    [{ quotes: [LIABILITY], checkId: "unlimited-liability" }],
    [{ quotes: [PAY], severity: "Low" }],
    [{ quotes: [INVENTED], severity: "High" }],
    [{ quotes: [INVENTED], severity: "Low" }],
  ];

  test("a dropped point leaves the flags, and \"no serious risks\", as they were", async () => {
    for (const flags of flagSets) {
      const plain = await analysisOf(scriptedModel({ flags, points: [{ quotes: [PAY] }] }));
      for (const points of [[], [{ quotes: [INVENTED] }], [{ quotes: [PAY] }, { quotes: [INVENTED] }]]) {
        assert.deepEqual(verdict(await analysisOf(scriptedModel({ flags, points }))), verdict(plain));
      }
    }
    assert.equal((await analysisOf(scriptedModel({ points: [{ quotes: [INVENTED] }] }))).noSeriousRisks, true);
  });

  test("a dropped flag isn't reported as a dropped point", async () => {
    const { summary } = await analysisOf(scriptedModel({ flags: [{ quotes: [INVENTED] }], points: [{ quotes: [PAY] }] }));
    assert.equal(summary.someDropped, false);
  });

  test("the summary request doesn't carry the person's red lines", async () => {
    const asked: ModelRequest[] = [];
    await run(async (request) => {
      asked.push(request);
      return scriptedModel()(request);
    });
    assert.equal(asked.length, 2);
    const [summary] = asked.filter(asksForSummary);
    for (const { text: redLine } of STARTER_RED_LINES) assert.ok(!JSON.stringify(summary!.messages).includes(redLine));
  });
});

describe("a summary that can't be relied on makes the whole analysis an error", () => {
  const good = pointsText({ quotes: [PAY] });
  const cases: [string, Partial<ModelReply>, string][] = [
    ["cut off", { text: good, finishReason: "length" }, "cut-off"],
    ["stopped by a filter", { text: good, finishReason: "content_filter" }, "cut-off"],
    ["empty", { text: "" }, "malformed"],
    ["not JSON", { text: "It's a design contract." }, "malformed"],
    ["half a JSON object", { text: good.slice(0, -3) }, "malformed"],
    ["no list of points", { text: "{}" }, "malformed"],
    ["points that aren't a list", { text: '{"points":"none"}' }, "malformed"],
    ["the flags instead", { text: flagsText() }, "malformed"],
    ["an unexpected field", { text: '{"points":[],"verdict":"fine"}' }, "malformed"],
    ["a point that isn't an object", { text: '{"points":["You are paid."]}' }, "malformed"],
    ["a point with no quotes field", { text: '{"points":[{"definitions":[],"claim":"You are paid."}]}' }, "malformed"],
    ["a point with an unexpected field", { text: JSON.stringify({ points: [{ quotes: [PAY], definitions: [], claim: "Paid.", advice: "Sign." }] }) }, "malformed"],
    ["a point that says nothing", { text: pointsText({ quotes: [PAY], claim: " " }) }, "malformed"],
    ["a quote that isn't text", { text: JSON.stringify({ points: [{ quotes: [4], definitions: [], claim: "Paid." }] }) }, "malformed"],
    ["a definition that isn't text", { text: JSON.stringify({ points: [{ quotes: [PAY], definitions: [null], claim: "Paid." }] }) }, "malformed"],
  ];
  for (const [name, summaryReply, reason] of cases) {
    test(name, async () => {
      const model = scriptedModel({ flags: [{ quotes: [LIABILITY] }], summaryReply });
      assert.deepEqual(await run(model), { ok: false, reason });
    });
  }

  for (const failing of ["summary", "flags"] as const) {
    test(`when the ${failing} request fails, with the other one stopped`, async () => {
      let stopped = false;
      const outcome = await run(async (request) => {
        if (asksForSummary(request) === (failing === "summary")) throw new Error(PAY);
        // Answers only to being stopped, as a slow provider would.
        await new Promise((_, reject) => request.signal!.addEventListener("abort", () => {
          stopped = true;
          reject(new Error("stopped"));
        }));
        return assert.fail();
      });
      assert.deepEqual(outcome, { ok: false, reason: "failed" });
      assert.ok(stopped);
    });
  }

  test("and the reason given is the first failure, not the stopping that followed it", async () => {
    const outcome = await run(async (request) => {
      if (asksForSummary(request)) return { text: good, finishReason: "length" };
      await new Promise((_, reject) => request.signal!.addEventListener("abort", () => reject(new Error("stopped"))));
      return assert.fail();
    });
    assert.deepEqual(outcome, { ok: false, reason: "cut-off" });
  });

  test("a complete reply with no points is a result", async () => {
    assert.deepEqual(await summaryOf(), { points: [], someDropped: false });
  });
});

test("the browser refuses a summary point whose sentence isn't at that place in the document", async (t) => {
  const analysis = await analysisOf(scriptedModel({ points: [{ quotes: [PAY] }] }));
  let body: unknown;
  t.mock.method(globalThis, "fetch", async () => Response.json(body));
  const ask = () => requestAnalysis({ text, freelanceAgreement: "yes" }, { token: null, signal: new AbortController().signal });

  body = analysis;
  assert.deepEqual(await ask(), { ok: true, analysis });

  const [point] = analysis.summary.points;
  const [source] = point!.sources;
  const bad = [
    { ...point, sources: [] },
    { ...point, sources: [{ ...source, text: INVENTED }] },
    { ...point, sources: [{ ...source, start: source!.start + 1 }] },
    { ...point, claim: undefined },
  ];
  for (const points of [...bad.map((entry) => [entry]), undefined]) {
    body = { ...analysis, summary: { points, someDropped: false } };
    assert.equal((await ask()).ok, false);
  }
  body = { ...analysis, summary: undefined };
  assert.equal((await ask()).ok, false);
});
