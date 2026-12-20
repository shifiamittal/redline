// Scores hand-made results. No model is called, and nothing here is a real result.

import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import type { Flag } from "../lib/analysis/types.ts";
import type { AnalysisResult, QuestionResult , Result } from "../scripts/evaluation/results.ts";
import { isMarked, reviewSheet } from "../scripts/evaluation/review.ts";
import { findRisk, highWithoutBasis, isExpected, rankingProblems, score, sourceProblem } from "../scripts/evaluation/score.ts";
import { checkFor, readAgreements } from "../scripts/evaluation/set.ts";
import { describeQuestions } from "../scripts/evaluation/summary.ts";
import type { Agreement, Key, Risk } from "../scripts/evaluation/set.ts";
import { readTap } from "../scripts/evaluation/test-evidence.ts";

const NO_CAP = "The Baker is liable for every loss without limit.";
const RECIPES = "All recipes the Baker uses belong to the Cafe, whenever they were written.";
const LATE = "The Cafe pays each invoice after 90 days.";
const FAIR = "The Baker keeps the Cafe's plans private.";
const TEXT = `BAKING AGREEMENT\n\n1.1 Liability. ${NO_CAP} ${FAIR}\n1.2 ${RECIPES}\n\n2. ${LATE}\n`;
const SLOW = "Payment later than 30 days after invoice, or only once the client is paid";

const risk = (riskType: string, severity: Risk["severity"], ...sentences: string[]): Risk => ({ id: riskType, riskType, severity, sentences });
const noCap = risk("Unlimited liability", "High", NO_CAP);
const recipes = risk("Losing earlier work", "High", RECIPES);
const late = risk(SLOW, "Medium", LATE);

function agreement(key: Partial<Key> = {}): Agreement {
  return { name: "01-baker", text: TEXT, key: { reasonable: false, planted: [noCap, recipes, late], acceptable: [], notHigh: [], unanswerable: [], answerable: [], ...key } };
}
const place = (sentence: string) => ({ start: TEXT.indexOf(sentence), end: TEXT.indexOf(sentence) + sentence.length, text: sentence });
function flag(checkId: string, severity: Flag["severity"], ...sentences: string[]): Flag {
  return { checkId, severity, gist: "A gist", claim: "A claim.", notCovered: null, dependsOn: null, sources: sentences.map(place), counterOffer: "New wording." };
}
const saved = { agreement: "01-baker", startedAt: "", seconds: 1, calls: [] };
function analysis(flags: Flag[], run = 1): AnalysisResult {
  return {
    ...saved, kind: "analysis", run,
    outcome: { ok: true, analysis: { summary: { points: [], someDropped: false }, flags, droppedClaims: "none", noSeriousRisks: false, checks: [], untuned: false } },
  };
}
const failedAnalysis: AnalysisResult = { ...saved, kind: "analysis", run: 1, outcome: { ok: false, reason: "malformed" } };

describe("matching a flag to a planted risk", () => {
  const verdict = (planted: Risk, ...flags: Flag[]) => findRisk(planted, analysis(flags), TEXT).verdict;

  test("is right with its sentence, its check and its severity", () => {
    assert.equal(verdict(noCap, flag("unlimited-liability", "High", NO_CAP)), "right");
  });
  test("needs only one of the risk's sentences", () => {
    assert.equal(verdict({ ...noCap, sentences: [RECIPES, NO_CAP] }, flag("unlimited-liability", "High", NO_CAP)), "right");
  });
  test("with another severity is the wrong level", () => {
    assert.equal(verdict(noCap, flag("unlimited-liability", "Medium", NO_CAP)), "wrong level");
  });
  test("goes by the worst of two flags on it", () => {
    assert.equal(verdict(late, flag("late-payment", "High", LATE), flag("late-payment", "Medium", LATE)), "wrong level");
  });
  test("under another check isn't found", () => {
    assert.equal(verdict(noCap, flag("other", "High", NO_CAP)), "other check");
  });
  test("with the right check on the sentence next to it is a miss", () => {
    assert.equal(verdict(noCap, flag("unlimited-liability", "High", FAIR)), "missed");
  });
  test("can't be found in a run that ended in an error", () => {
    assert.equal(findRisk(noCap, failedAnalysis, TEXT).verdict, "no result");
  });
});

test("every risk name in the answer keys leads to a check", () => {
  const types = readAgreements(join(import.meta.dirname, "..", "evaluation", "agreements")).flatMap(({ key }) => key.planted.map(({ riskType }) => riskType));
  assert.equal(checkFor("Non-compete"), "non-compete");
  assert.equal(checkFor(SLOW), "late-payment");
  assert.equal(checkFor("Other: Unlimited unpaid changes"), "other");
  assert.doesNotThrow(() => types.forEach(checkFor));
  assert.throws(() => checkFor("Bad weather"));
});

describe("the second check on source sentences", () => {
  test("accepts sentences wherever they start", () => {
    for (const sentence of [NO_CAP, FAIR, RECIPES, LATE]) assert.equal(sourceProblem(place(sentence), TEXT), null, sentence);
  });
  const wrong = {
    "a changed word": { ...place(NO_CAP), text: NO_CAP.replace("without", "up to a") },
    "the right words at the wrong place": { ...place(NO_CAP), start: 0, end: NO_CAP.length },
    "a missing start": place("liable for every loss without limit."),
    "a missing end": place("The Baker is liable for every loss"),
    "nothing": { start: 0, end: 0, text: "" },
  };
  for (const [name, source] of Object.entries(wrong)) test(`refuses ${name}`, () => assert.notEqual(sourceProblem(source, TEXT), null));
});

describe("ranking", () => {
  const serious = flag("losing-earlier-work", "High", RECIPES);
  test("slow payment above earlier work is a problem, and below it isn't", () => {
    assert.equal(rankingProblems(analysis([flag("late-payment", "High", LATE), serious]), agreement()).length, 1);
    assert.equal(rankingProblems(analysis([serious, flag("late-payment", "High", LATE)]), agreement()).length, 0);
  });
  test("a slow-payment clause filed under another check still counts", () => {
    assert.equal(rankingProblems(analysis([flag("other", "High", LATE), serious]), agreement()).length, 1);
  });
});

describe("High flags", () => {
  test("have no basis when the key has no High risk in their sentences", () => {
    const given = analysis([flag("other", "High", NO_CAP), flag("late-payment", "High", LATE), flag("other", "Low", FAIR)]);
    assert.deepEqual(highWithoutBasis(given, agreement()).map(({ id }) => id), ["01-baker/run-1#2"]);
  });
  test("in a reasonable agreement are reported against it, and so is an error", () => {
    const fair = agreement({ reasonable: true, planted: [] });
    assert.equal(score([analysis([flag("other", "High", FAIR)])], [fair]).reasonable[0]!.high.length, 1);
    assert.equal(score([analysis([flag("other", "Low", FAIR)])], [fair]).reasonable[0]!.high.length, 0);
    assert.equal(score([failedAnalysis], [fair]).reasonable[0]!.failed, true);
  });
});

test("a question passes only with the outcome its key expects", () => {
  const asked = (kind: QuestionResult["kind"], outcome: QuestionResult["outcome"]): QuestionResult => ({ ...saved, kind, number: 1, question: "When?", outcome });
  type Outcome = QuestionResult["outcome"];
  const answered: Outcome = { ok: true, answer: { outcome: "answered", claims: [], partial: false } };
  const silent: Outcome = { ok: true, answer: { outcome: "not-answered" } };
  const unbacked: Outcome = { ok: true, answer: { outcome: "unbacked" } };
  const failed: Outcome = { ok: false, reason: "failed" };
  assert.deepEqual([answered, silent, unbacked, failed].map((outcome) => isExpected(asked("unanswerable", outcome))), [false, true, false, false]);
  assert.deepEqual([answered, silent, unbacked].map((outcome) => isExpected(asked("answerable", outcome))), [true, false, false]);
});

test("fixed checks are scored in every run and other risks in the first", () => {
  const complete = [flag("unlimited-liability", "High", NO_CAP), flag("losing-earlier-work", "High", RECIPES), flag("late-payment", "Medium", LATE)];
  const { fixed, others, othersEveryRun, claims, claimProblems, ranked } = score([analysis(complete), analysis(complete.slice(0, 1), 2)], [agreement()]);
  assert.deepEqual(fixed.map(({ verdict }) => verdict), ["right", "right", "right", "missed"]);
  assert.deepEqual(others.map(({ verdict }) => verdict), ["right"]);
  assert.deepEqual(othersEveryRun.map(({ verdict }) => verdict), ["right", "missed"]);
  assert.deepEqual([claims, claimProblems.length, ranked], [4, 0, 1]);
});

describe("the review sheet", () => {
  test("shows each flag beside its sentence, and can tell when a person has written in it", () => {
    const sheet = reviewSheet([analysis([flag("late-payment", "Medium", LATE)])]);
    assert.ok(sheet.indexOf(`> ${LATE}`) > 0 && sheet.indexOf(`> ${LATE}`) < sheet.indexOf("Claim: A claim."));
    const folder = mkdtempSync(join(tmpdir(), "redline-review-"));
    const path = join(folder, "REVIEW.md");
    try {
      assert.equal(isMarked(path), false);
      const marks = { [sheet]: false, [sheet.replace("[ ] agree", "[x] agree")]: true, [sheet.replace("Comment:", "Comment: wrong")]: true, [sheet.replace("Reviewer:", "Reviewer: A. Person")]: true };
      for (const [text, expected] of Object.entries(marks)) {
        writeFileSync(path, text);
        assert.equal(isMarked(path), expected);
      }
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});

test("a named test counts as passed only if it and everything in it passed", () => {
  const tap = (inner: string, outer = "ok") => `TAP version 13\n# Subtest: a group\n    # Subtest: one\n    ok 1 - one\n    # Subtest: two\n    ${inner}\n    1..2\n${outer} 1 - a group\n1..1\n`;
  assert.deepEqual(readTap(tap("ok 2 - two"), "a group"), { passed: true, cases: 2 });
  assert.deepEqual(readTap(tap("ok 2 - two"), "two"), { passed: true, cases: 1 });
  assert.equal(readTap(tap("not ok 2 - two", "not ok"), "a group").passed, false);
  assert.equal(readTap(tap("ok 2 - two # SKIP"), "a group").passed, false);
  assert.equal(readTap(tap("ok 2 - two"), "another group").passed, false);
});

test("a summary of the questions counts each kind and lists the ones that went wrong", () => {
  const question = (kind: "answerable" | "unanswerable", number: number, answer: unknown) =>
    ({ ...saved, kind, number, question: `Question ${number}?`, outcome: { ok: true, answer } }) as Result;
  const summary = describeQuestions([
    question("unanswerable", 1, { outcome: "not-answered" }),
    question("unanswerable", 2, { outcome: "answered", claims: [{ claim: "Made up.", sources: [] }] }),
    question("answerable", 1, { outcome: "answered", claims: [] }),
    analysis([]),
  ]);
  assert.match(summary, /met with "it does not say": 1 of 2$/m);
  assert.match(summary, /answered: 1 of 1$/m);
  assert.match(summary, /unanswerable-2: answered\. "Question 2\?"\n    Made up\./);
  assert.doesNotMatch(summary, /unanswerable-1/);
});
