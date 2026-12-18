import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import type { Model, ModelReply, ModelRequest } from "../lib/analysis/model.ts";
import { STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import { requestAnalysis } from "../lib/analysis/request-analysis.ts";
import { readFixture } from "./support/fixtures.ts";
import type { ModelFlag } from "./support/model-flag.ts";
import { asksForOffers, flagsAskedAbout, offersText, plainWording, scriptedModel } from "./support/scripted-model.ts";
import type { ModelOffer } from "./support/scripted-model.ts";

const contract = readFixture("adhesion-contract");
const sentences = (id: string) => contract.planted.find((risk) => risk.id === id)!.sentences;
const LIABILITY = sentences("unlimited-liability")[0]!;
const SHORT_NOTICE = sentences("short-notice-ending")[0]!;
const INVENTED = "The Client may keep the Freelancer's laptop.";

const HIGH = { quotes: [LIABILITY], checkId: "unlimited-liability" };
const LOW = { quotes: [SHORT_NOTICE], checkId: "short-notice-ending" };
const CAP = "The most the Freelancer may have to pay the Client is the total of the Fees the Client has paid.";
const NOTICE = "The Client may end this Agreement by giving the Freelancer 30 days' written notice.";

async function run(model: Model, text = contract.text) {
  const requests: ModelRequest[] = [];
  const outcome = await analyse({ text, freelanceAgreement: "yes", redLines: STARTER_RED_LINES }, async (request) => {
    requests.push(request);
    return model(request);
  });
  return { outcome, asked: requests.filter(asksForOffers) };
}

async function shown(flags: Partial<ModelFlag>[], offers: ModelOffer[][], text?: string) {
  const { outcome, asked } = await run(scriptedModel({ flags, offers }), text);
  assert.ok(outcome.ok);
  return { offers: outcome.analysis.flags.map((flag) => flag.counterOffer), analysis: outcome.analysis, asked };
}

describe("every flag shown has a counter-offer", () => {
  test("and it is the one written for that flag, whatever order they came in", async () => {
    const { analysis } = await shown([LOW, HIGH], [[{ flag: 2, wording: NOTICE }, { flag: 1, wording: ` ${CAP}\n` }]]);
    assert.deepEqual(analysis.flags.map(({ checkId, counterOffer }) => [checkId, counterOffer]), [
      ["unlimited-liability", CAP],
      ["short-notice-ending", NOTICE],
    ]);
  });

  test("a missing one is asked for again, without asking again for the rest", async () => {
    const { offers, asked } = await shown([HIGH, LOW], [[{ flag: 2, wording: NOTICE }], [{ flag: 1, wording: CAP }]]);
    assert.deepEqual(offers, [CAP, NOTICE]);
    assert.deepEqual(asked.map((request) => flagsAskedAbout(request).map(({ flag }) => flag)), [[1, 2], [1]]);
  });

  test("if it is still missing the whole analysis is an error, so the flag is neither hidden nor shown without one", async () => {
    const { outcome, asked } = await run(scriptedModel({ flags: [HIGH, LOW], offers: [[{ flag: 2, wording: NOTICE }], []] }));
    assert.deepEqual(outcome, { ok: false, reason: "malformed" });
    assert.equal(asked.length, 2);
  });

  test("none is asked for when there is no flag to show", async () => {
    for (const flags of [[], [{ quotes: [INVENTED] }], [{ ...LOW, costsPerson: false }]]) {
      assert.equal((await shown(flags, [])).asked.length, 0);
    }
  });
});

test("a dropped flag gets no counter-offer, and nothing it said is passed on", async () => {
  const dropped = { quotes: [INVENTED], checkId: "non-compete", claim: "Secret claim.", gist: "Secret gist" };
  const { offers, asked } = await shown([dropped, HIGH], [[{ flag: 1, wording: CAP }]]);
  assert.deepEqual(offers, [CAP]);
  assert.deepEqual(flagsAskedAbout(asked[0]!).map((flag) => flag.sentences), [[LIABILITY]]);
  assert.ok(!JSON.stringify(asked).includes("Secret"));
});

describe("wording that states something the contract doesn't have", () => {
  const refused: [string, string][] = [
    ["a clause that isn't there", "The Freelancer will pay no more than the limit in clause 14.2."],
    ["a clause that isn't there, after one that is", "Clauses 11.2 and 11.9 apply to the notice."],
    ["a section that isn't there", "The limit in Section 27 applies."],
    ["a schedule that isn't there", "The limit is the sum in Schedule 3."],
    ["a lettered annex that isn't there", "The limit is the sum in Annex B."],
    ["its own invented clause number", "10.7 The Freelancer will pay no more than the Fees."],
    ["a sum of money", "The Freelancer will pay no more than 5,000 pounds."],
    ["a sum in another currency", "The Freelancer will pay no more than 2,400 euros."],
    ["a sum in a currency written another way", "The Freelancer will pay no more than 90,000 rupees."],
    ["a date", "This limit applies from 1 September 2026."],
    ["the same sentence again", LIABILITY],
    ["the same sentence again with other spacing", LIABILITY.replaceAll(" ", "\n")],
    ["nothing", "  "],
  ];
  for (const [name, wording] of refused) {
    test(`is never shown: ${name}`, async () => {
      const { offers, asked } = await shown([HIGH], [[{ flag: 1, wording }], [{ flag: 1, wording: CAP }]]);
      assert.deepEqual(offers, [CAP]);
      assert.equal(asked.length, 2);
      const { outcome } = await run(scriptedModel({ flags: [HIGH], offers: [[{ flag: 1, wording }], [{ flag: 1, wording }]] }));
      assert.deepEqual(outcome, { ok: false, reason: "malformed" });
    });
  }

  const allowed: [string, string][] = [
    ["a clause that is there", "Clause 10.3 applies only up to the total of the Fees in Schedule 2."],
    ["a whole clause that is there", "Section 5 and clause 6 apply."],
    ["a part of a clause", "The limit in clause 10.3(a) applies."],
    ["a new length of time", "The Client will pay each invoice within 30 days of the invoice date."],
    ["a new percentage", "The Client will pay half the Fees, or 50%, at the start."],
    ["a sum from the contract, written another way", "The Freelancer will pay no more than £2,400."],
    ["a date from the contract", "This limit applies from 16 March 2026."],
    ["a blank", "The Freelancer will pay no more than [amount] after [date]."],
  ];
  for (const [name, wording] of allowed) {
    test(`isn't confused with ${name}`, async () => {
      const { offers, asked } = await shown([HIGH], [[{ flag: 1, wording }]]);
      assert.deepEqual(offers, [wording]);
      assert.equal(asked.length, 1);
    });
  }

  test("a clause number in the middle of another number isn't that clause", async () => {
    const text = `${LIABILITY}\n15.21 The fee is 14.25 pounds.`;
    const { asked } = await shown([HIGH], [[{ flag: 1, wording: "Clause 5.2 applies, and clause 4.2 does too." }], [{ flag: 1, wording: CAP }]], text);
    assert.equal(asked.length, 2);
  });
});

describe("a counter-offer reply that can't be relied on makes the whole analysis an error", () => {
  const good = offersText({ flag: 1, wording: CAP });
  const cases: [string, Partial<ModelReply>, string][] = [
    ["cut off", { text: good, finishReason: "length" }, "cut-off"],
    ["empty", { text: "" }, "malformed"],
    ["not JSON", { text: CAP }, "malformed"],
    ["no list", { text: "{}" }, "malformed"],
    ["an unexpected field", { text: '{"offers":[],"advice":"Sign."}' }, "malformed"],
    ["an offer with an unexpected field", { text: JSON.stringify({ offers: [{ flag: 1, wording: CAP, advice: "Sign." }] }) }, "malformed"],
    ["wording that isn't text", { text: JSON.stringify({ offers: [{ flag: 1, wording: null }] }) }, "malformed"],
    ["a flag nobody asked about", { text: offersText({ flag: 1, wording: CAP }, { flag: 2, wording: CAP }) }, "malformed"],
    ["two for one flag", { text: offersText({ flag: 1, wording: CAP }, { flag: 1, wording: NOTICE }) }, "malformed"],
  ];
  for (const [name, offersReply, reason] of cases) {
    test(name, async () => {
      const { outcome } = await run(scriptedModel({ flags: [HIGH], offersReply }));
      assert.deepEqual(outcome, { ok: false, reason });
    });
  }

  test("no reply at all", async () => {
    const { outcome } = await run(async (request) => {
      if (asksForOffers(request)) throw new Error(LIABILITY);
      return scriptedModel({ flags: [HIGH] })(request);
    });
    assert.deepEqual(outcome, { ok: false, reason: "failed" });
  });
});

test("the browser refuses a flag that arrives without a counter-offer", async (t) => {
  const { analysis } = await shown([HIGH], []);
  assert.equal(analysis.flags[0]!.counterOffer, plainWording(1));
  let body: unknown;
  t.mock.method(globalThis, "fetch", async () => Response.json(body));
  const ask = () => requestAnalysis({ text: contract.text, freelanceAgreement: "yes" }, { token: null, signal: new AbortController().signal });

  body = analysis;
  assert.deepEqual(await ask(), { ok: true, analysis });
  for (const counterOffer of [undefined, null, " "]) {
    body = { ...analysis, flags: [{ ...analysis.flags[0], counterOffer }] };
    assert.equal((await ask()).ok, false);
  }
});
