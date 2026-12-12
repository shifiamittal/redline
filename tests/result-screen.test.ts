import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { analyse } from "../lib/analysis/analyse.ts";
import { FIXED_CHECKS, STARTER_RED_LINES } from "../lib/analysis/red-lines.ts";
import type { RedLine } from "../lib/analysis/red-lines.ts";
import type { FreelanceAnswer } from "../lib/analysis/types.ts";
import { readFixture } from "./support/fixtures.ts";
import { modelFlag } from "./support/model-flag.ts";
import type { ModelFlag } from "./support/model-flag.ts";
import { renderResult, wordsIn } from "./support/render.ts";

const contract = readFixture("adhesion-contract");
const sentences = (id: string) => contract.planted.find((risk) => risk.id === id)!.sentences;
const LIABILITY = sentences("unlimited-liability")[0]!;
const SHORT_NOTICE = sentences("short-notice-ending")[0]!;
const ARBITRATION = sentences("private-arbitration-no-group-claims");
const INVENTED = "The Client may keep the Freelancer's laptop.";
const VERDICT = "We found no serious risks in what we checked.";
const ALL_CHECKS: readonly RedLine[] = [...FIXED_CHECKS, ...STARTER_RED_LINES];

/** What a person is shown for this reply, from the real analysis and the real screen. */
async function screen(flags: Partial<ModelFlag>[], { freelanceAgreement = "yes", text = contract.text }: { freelanceAgreement?: FreelanceAnswer; text?: string } = {}) {
  const outcome = await analyse(
    { text, freelanceAgreement, redLines: STARTER_RED_LINES },
    async () => ({ text: JSON.stringify({ flags: flags.map(modelFlag) }), finishReason: "stop" }),
  );
  assert.ok(outcome.ok);
  const html = renderResult({ text, analysis: outcome.analysis });
  return { html, words: wordsIn(html) };
}

const LOW = { quotes: [SHORT_NOTICE], checkId: "short-notice-ending", gist: "Short notice" };
const HIGH = { quotes: [LIABILITY], checkId: "unlimited-liability", gist: "No cap" };
const DROPPED_HIGH = { quotes: [INVENTED], checkId: "non-compete", claim: "A dropped claim.", gist: "Dropped gist" };
const DROPPED_LOW = { quotes: [INVENTED], severity: "Low", claim: "A dropped claim.", gist: "Dropped gist" };

describe("a contract with nothing serious in it", () => {
  test("gets the plain sentence with every check that ran", async () => {
    const { words } = await screen([]);
    assert.ok(words.includes(VERDICT));
    for (const { text } of ALL_CHECKS) assert.ok(words.includes(text), text);
  });

  test("still shows its Low flags, called minor", async () => {
    const { words } = await screen([LOW]);
    assert.ok(words.includes(VERDICT) && words.includes("minor") && words.includes("Short notice"));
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

test("no result calls a contract safe, or says Redline can't be wrong", async () => {
  for (const flags of [[], [LOW], [HIGH], [DROPPED_HIGH], [DROPPED_LOW], [HIGH, LOW, DROPPED_HIGH]]) {
    for (const freelanceAgreement of ["yes", "no"] as const) {
      const { words } = await screen(flags, { freelanceAgreement });
      assert.doesNotMatch(words, /\bsafe/i);
      assert.match(words, /Redline can miss things, and it can misread a sentence/);
    }
  }
});
