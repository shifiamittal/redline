import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import { FIXED_CHECKS, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import type { RedLine } from "../lib/analysis/red-lines.ts";
import type { FreelanceAnswer } from "../lib/analysis/types.ts";
import { readFixture } from "./support/fixtures.ts";
import type { ModelFlag } from "./support/model-flag.ts";
import { renderResult, renderResultHead, wordsIn } from "./support/render.ts";
import { scriptedModel } from "./support/scripted-model.ts";
import type { ModelOffer, ModelPoint } from "./support/scripted-model.ts";

const contract = readFixture("adhesion-contract");
const sentences = (id: string) => contract.planted.find((risk) => risk.id === id)!.sentences;
const LIABILITY = sentences("unlimited-liability")[0]!;
const SHORT_NOTICE = sentences("short-notice-ending")[0]!;
const ARBITRATION = sentences("private-arbitration-no-group-claims");
const INVENTED = "The Client may keep the Freelancer's laptop.";
const VERDICT = "We found no serious risks in what we checked.";
const ALL_CHECKS: readonly RedLine[] = [...FIXED_CHECKS, ...STARTER_RED_LINES];

/** What a person is shown for this reply, from the real analysis and the real screen. */
async function screen(flags: Partial<ModelFlag>[], { freelanceAgreement = "yes", text = contract.text, points = [], offers, redLines = STARTER_RED_LINES }: { redLines?: readonly RedLine[]; freelanceAgreement?: FreelanceAnswer; text?: string; points?: Partial<ModelPoint>[]; offers?: ModelOffer[] } = {}) {
  const outcome = await analyse(
    { text, freelanceAgreement, redLines },
    scriptedModel({ flags, points, ...(offers && { offers: [offers] }) }),
  );
  assert.ok(outcome.ok);
  const html = renderResult({ text, analysis: outcome.analysis });
  const title = wordsIn(renderResultHead({ analysis: outcome.analysis, name: "", children: null }));
  return { html, words: wordsIn(html), title };
}

const LOW = { quotes: [SHORT_NOTICE], checkId: "short-notice-ending", gist: "Short notice" };
const HIGH = { quotes: [LIABILITY], checkId: "unlimited-liability", gist: "No cap" };
const DROPPED_HIGH = { quotes: [INVENTED], checkId: "non-compete", claim: "A dropped claim.", gist: "Dropped gist" };
const DROPPED_LOW = { quotes: [INVENTED], severity: "Low", claim: "A dropped claim.", gist: "Dropped gist" };

describe("a contract with nothing serious in it", () => {
  test("gets the plain sentence with every check that ran", async () => {
    const { words } = await screen([], { points: [{ quotes: ["The monthly fee is 2,400 pounds."], claim: "You are paid 2,400 pounds a month." }] });
    assert.ok(words.includes(VERDICT));
    for (const { text } of ALL_CHECKS) assert.ok(words.includes(text), text);
  });

  test("still shows its Low flags, called minor", async () => {
    const { words } = await screen([LOW]);
    assert.ok(words.includes(VERDICT) && words.includes("minor") && words.includes("Short notice"));
  });
});

describe("text with no contract terms in it", () => {
  const text = "Leek and potato soup\n\nMelt the butter in a large pan. Add the leeks and cook gently for ten minutes.";

  test("is never told that no serious risks were found", async () => {
    for (const freelanceAgreement of ["yes", "not-sure"] as const) {
      const { words, title } = await screen([], { text, freelanceAgreement });
      assert.ok(!words.includes(VERDICT) && !words.includes("What we checked"));
      assert.ok(!title.includes("Nothing flagged"));
      assert.ok(words.includes("Redline found no contract terms in this text"));
      assert.ok(title.includes("No contract terms found"));
    }
  });
});

describe("a contract with something serious in it", () => {
  test("never gets that sentence", async () => {
    for (const flags of [[HIGH], [LOW, HIGH], [DROPPED_HIGH], [LOW, DROPPED_HIGH]]) {
      assert.ok(!(await screen(flags)).words.includes(VERDICT));
    }
  });

  test("lists the checks that flagged nothing, and only those", async () => {
    const { words } = await screen([HIGH]);
    const listed = words.slice(words.indexOf("Also checked, nothing flagged"), words.indexOf("Your contract"));
    assert.deepEqual(ALL_CHECKS.filter(({ text }) => !listed.includes(text)).map(({ id }) => id), ["unlimited-liability"]);
  });
});

describe("the red lines in force for a result", () => {
  const redLines: RedLine[] = [
    { id: "mine-1", text: "Less than 30 days of notice", severity: "Medium" },
    { id: "mine-2", text: "Weekend work", severity: "Medium" },
  ];

  test("are all shown, each beside what it found", async () => {
    const { words } = await screen([{ ...HIGH, ownRedLines: ["mine-1"] }], { redLines });
    const flagged = words.slice(words.indexOf("Checked and flagged"), words.indexOf("Also checked, nothing flagged"));
    const rest = words.slice(words.indexOf("Also checked, nothing flagged"), words.indexOf("Ask about your contract"));
    assert.ok(flagged.includes("Unlimited liability") && flagged.includes("Less than 30 days of notice"));
    assert.ok(rest.includes("Losing earlier work") && rest.includes("Weekend work"));
    assert.ok(!rest.includes("Less than 30 days of notice") && !flagged.includes("Weekend work"));
  });

  test("are that run's and not the starter list", async () => {
    const { words } = await screen([], { redLines });
    for (const { text } of [...FIXED_CHECKS, ...redLines]) assert.ok(words.includes(text), text);
    for (const { text } of STARTER_RED_LINES) assert.ok(!words.includes(text), text);
  });
});

describe("a dropped claim", () => {
  test("is owned up to, without a word of what it said", async () => {
    for (const dropped of [DROPPED_HIGH, DROPPED_LOW]) {
      const { html, words } = await screen([dropped]);
      assert.match(words, /exact sentence (?:from|in) your contract/);
      assert.ok(!/dropped/i.test(html));
    }
  });

  test("stops the list of checks from reading as proof that nothing is there", async () => {
    for (const flags of [[HIGH, DROPPED_HIGH], [DROPPED_HIGH], [DROPPED_LOW]]) {
      const { words } = await screen(flags);
      assert.ok(!words.includes("nothing flagged"));
      assert.ok(words.includes("your contract may still contain one of these"));
    }
  });
});

test("only a document that wasn't called a freelance agreement gets the untuned note", async () => {
  for (const [answer, noted] of [["yes", false], ["no", true], ["not-sure", true]] as const) {
    assert.equal((await screen([], { freelanceAgreement: answer })).words.includes("tuned for freelance agreements"), noted);
  }
});

describe("the summary", () => {
  const PAY = "The monthly fee is 2,400 pounds.";
  const POINT = { quotes: [PAY], claim: "You are paid 2,400 pounds a month." };
  const LONG_POINT = { quotes: ARBITRATION, claim: "Disputes are settled in private." };
  const DROPPED_POINT = { quotes: [INVENTED], claim: "A dropped point." };
  const NONE = "Redline has no summary to show you";
  const PART = "left part of this summary out";

  test("comes before the flags, each point followed by every sentence it rests on", async () => {
    const { words } = await screen([HIGH], { points: [POINT, LONG_POINT] });
    const order = ["What you'd be agreeing to", POINT.claim, PAY, LONG_POINT.claim, ...ARBITRATION, "No cap"].map((part) => words.indexOf(part));
    assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1]!)), String(order));
  });

  test("has no severity and adds no tab or mark to the sheet", async () => {
    const { html } = await screen([], { points: [POINT] });
    assert.ok(html.includes(POINT.claim));
    assert.doesNotMatch(html, /data-severity|<mark/);
  });

  test("owns up to a point left out, without a word of what it said", async () => {
    const { html, words } = await screen([], { points: [POINT, DROPPED_POINT] });
    assert.ok(words.includes(PART) && !words.includes(NONE));
    assert.ok(!/dropped/i.test(html));
    assert.ok(!(await screen([], { points: [POINT] })).words.includes(PART));
  });

  test("says there is none to show when no point is left", async () => {
    for (const points of [[], [DROPPED_POINT]]) {
      const { html, words } = await screen([HIGH], { points });
      assert.ok(words.includes(NONE) && !words.includes(PART));
      assert.ok(!/dropped/i.test(html));
    }
  });

  test("changes nothing said about risk when a point is left out", async () => {
    const { words } = await screen([], { points: [DROPPED_POINT] });
    assert.ok(words.includes(VERDICT) && words.includes("What we checked"));
    assert.ok(!words.includes("your contract may still contain one of these"));
  });
});

describe("the sheet", () => {
  const tabs = (html: string) => [...html.matchAll(/<button[^>]*class="tab"[^>]*data-flag="(\d+)" data-block="(\d+)"/g)].map(([, flag, block]) => ({ flag, block }));

  test("shows every word of the contract", async () => {
    const { html } = await screen([HIGH, LOW, { quotes: ARBITRATION, checkId: "private-arbitration" }]);
    const marks = [...html.matchAll(/<mark[^>]*>(.*?)<\/mark>/gs)].map(([, words]) => wordsIn(words!));
    for (const sentence of [LIABILITY, SHORT_NOTICE, ARBITRATION[0]!]) assert.ok(marks.includes(sentence), sentence);
    const squash = (text: string) => text.replace(/\s+/g, "").replace(/’/g, "'");
    const sheet = squash(wordsIn(html.replace(/<div class="tabs">.*?<\/div>/gs, "").replace(/<div id="[^"]*" role="group".*?<\/div><\/div><\/div>/gs, "")));
    assert.ok(sheet.includes(squash(contract.text)));
  });

  test("gives every flag its own tab when they share a sentence", async () => {
    const { html } = await screen([HIGH, { ...HIGH, checkId: "other", severity: "Medium" }]);
    assert.deepEqual(tabs(html).map(({ flag }) => flag), ["0", "1"]);
    assert.equal(new Set(tabs(html).map(({ block }) => block)).size, 1);
  });

  test("puts a tab at each place a flag quotes from, and the far sentence in its note", async () => {
    const { html } = await screen([{ quotes: [LIABILITY, SHORT_NOTICE], checkId: "unlimited-liability" }]);
    assert.deepEqual(tabs(html).map(({ flag }) => flag), ["0", "0"]);
    assert.equal(new Set(tabs(html).map(({ block }) => block)).size, 2);
    assert.ok(wordsIn(html.slice(html.indexOf("<blockquote>"), html.indexOf("</blockquote>"))).includes(SHORT_NOTICE));
  });

  test("writes the severity word on every tab", async () => {
    const { html } = await screen([HIGH, LOW, { quotes: [ARBITRATION[0]!], severity: "Medium" }]);
    for (const severity of ["High", "Medium", "Low"]) {
      assert.match(html, new RegExp(`class="tab" data-severity="${severity}"[^>]*><span class="severity">${severity}</span>`));
    }
  });
});

describe("a counter-offer", () => {
  const WORDING = "The Freelancer will pay no more than [amount] in total.";
  const LABEL = "Suggested wording";
  const NOT_YOURS = "It isn't in your contract.";
  const offers = [{ flag: 1, wording: WORDING }];

  test("comes after the claim, under words that say Redline wrote it and it isn't in the contract", async () => {
    const { words } = await screen([HIGH], { offers });
    const order = ["A claim.", LABEL, "Redline wrote this", NOT_YOURS, WORDING, "Copy this wording"].map((part) => words.lastIndexOf(part));
    assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1]!)), String(order));
  });

  test("is never set as a quote or marked on the sheet", async () => {
    const { html } = await screen([{ ...HIGH, quotes: [LIABILITY, SHORT_NOTICE] }], { offers });
    const quoted = [...html.matchAll(/<(mark|blockquote)\b.*?<\/\1>/gs)].map(([found]) => found).join();
    assert.ok(html.includes(WORDING) && quoted.includes(LIABILITY) && !quoted.includes(WORDING));
  });

  test("says to fill in its blanks, only if it has any", async () => {
    const BLANKS = "Fill in anything in [square brackets]";
    assert.ok((await screen([HIGH], { offers })).words.includes(BLANKS));
    assert.ok(!(await screen([HIGH], { offers: [{ flag: 1, wording: "The Freelancer will pay no more than the Fees." }] })).words.includes(BLANKS));
  });
});

test("no result calls a contract safe, or says Redline can't be wrong", async () => {
  for (const flags of [[], [LOW], [HIGH], [DROPPED_HIGH], [DROPPED_LOW], [HIGH, LOW, DROPPED_HIGH]]) {
    for (const freelanceAgreement of ["yes", "no"] as const) {
      const { words } = await screen(flags, { freelanceAgreement });
      assert.doesNotMatch(words, /\bsafe/i);
      assert.match(words, /Redline can miss things, and it can misread a sentence/);
    }
  }
});
