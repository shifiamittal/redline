import { FIXED_CHECKS, isFixedCheck } from "../../lib/analysis/red-lines.ts";
import type { Severity } from "../../lib/analysis/red-lines.ts";
import type { Flag, SourceSentence, SummaryPoint } from "../../lib/analysis/types.ts";
import type { AnalysisResult, QuestionResult, Result } from "./results.ts";
import { idOf } from "./results.ts";
import { checkFor } from "./set.ts";
import type { Agreement, Risk } from "./set.ts";

/*
 * How a flag is matched to an answer key. Settled before the first real run.
 *
 * A flag TOUCHES a risk when one of its source sentences overlaps one of the
 * risk's sentences in the agreement. Being next to it, or in the same clause,
 * isn't enough.
 *
 * A planted risk is FOUND when a flag touches it and is filed under the check
 * the key names. It is RIGHT when the worst such flag also has the key's
 * severity, and WRONG LEVEL when it has another. If flags touch it only under
 * other checks it is OTHER CHECK, which doesn't count as found: one sentence can
 * hold two risks, so a flag on it may be about the other one. A person can
 * overrule that, so these are listed. Otherwise it is MISSED.
 */
export type Verdict = "right" | "wrong level" | "other check" | "missed" | "no result";
export type Finding = { agreement: string; run: number; risk: Risk; verdict: Verdict; flags: NumberedFlag[] };
/** `id` is the result and the flag's place in it, such as "01-hotel-brand-identity/run-1#2". */
export type NumberedFlag = { id: string; flag: Flag };

type Place = { start: number; end: number };

/** Where a key's sentences are. They are known to be in the text: tests/evaluation-set.test.ts checks. */
function placesOf(text: string, sentences: string[]): Place[] {
  return sentences.map((sentence) => {
    const start = text.indexOf(sentence);
    if (start < 0) throw new Error(`A key quotes a sentence its agreement doesn't have: ${sentence}`);
    return { start, end: start + sentence.length };
  });
}

/** Goes by where the sentence says it is, so a source in the wrong place can't count as found. */
export function touches(flag: Flag, text: string, sentences: string[]): boolean {
  return placesOf(text, sentences).some((place) => flag.sources.some((source) => place.start < source.end && source.start < place.end));
}

export function flagsIn(result: AnalysisResult): NumberedFlag[] {
  return result.outcome.ok ? result.outcome.analysis.flags.map((flag, i) => ({ id: `${idOf(result)}#${i + 1}`, flag })) : [];
}

export function findRisk(risk: Risk, result: AnalysisResult, text: string): Finding {
  const base = { agreement: result.agreement, run: result.run, risk };
  if (!result.outcome.ok) return { ...base, verdict: "no result", flags: [] };
  const touching = flagsIn(result).filter(({ flag }) => touches(flag, text, risk.sentences));
  const matching = touching.filter(({ flag }) => flag.checkId === checkFor(risk.riskType));
  if (touching.length === 0) return { ...base, verdict: "missed", flags: [] };
  if (matching.length === 0) return { ...base, verdict: "other check", flags: touching };
  // Flags are kept worst first, so the first is the level a person sees for the clause.
  return { ...base, verdict: matching[0]!.flag.severity === risk.severity ? "right" : "wrong level", flags: matching };
}

export const isFound = ({ verdict }: Finding) => verdict === "right" || verdict === "wrong level";
export const isFixedRisk = ({ riskType }: Risk) => isFixedCheck(checkFor(riskType));

/**
 * What is wrong with a sentence shown as a claim's source, or null. Written
 * apart from the product's own source check, which it must not lean on: the
 * sentence must be the agreement's own characters at the place it gives, and
 * must begin and end where a sentence does.
 */
export function sourceProblem({ start, end, text: shown }: SourceSentence, text: string): string | null {
  if (!shown.trim() || text.slice(start, end) !== shown) return "not word for word in the agreement";
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const before = text.slice(lineStart, start);
  // Opening the line, alone or after its number, or following a sentence that ended.
  const opensLine = /^\s*(?:[A-Z]?\d+(?:\.\d+)*[.)]?\s+|\([a-z\d]+\)\s+|[-•*]\s+)?["“(]?$/.test(before);
  if (!opensLine && !/[.!?]["”’)]*\s+["“(]?$/.test(before)) return "doesn't begin where a sentence does";
  const after = text.slice(end);
  const ended = /[.!?]["”’)]*$/.test(shown) ? /^["”’)]*(?:\s|$)/.test(after) : /^\s*(?:\n|$)/.test(after);
  return ended ? null : "doesn't end where a sentence does";
}

/** Every claim a person would have been shown, with its sources. */
export function claimsIn(result: Result): { id: string; claim: string; sources: SourceSentence[] }[] {
  const { outcome } = result;
  if (!outcome.ok) return [];
  const number = (of: string, claims: SummaryPoint[]) => claims.map(({ claim, sources }, i) => ({ id: `${idOf(result)}${of}${i + 1}`, claim, sources }));
  if ("answer" in outcome) return outcome.answer.outcome === "answered" ? number(" claim ", outcome.answer.claims) : [];
  return [...number("#", outcome.analysis.flags), ...number(" summary point ", outcome.analysis.summary.points)];
}

export type Problem = { id: string; claim: string; sentence: string; problem: string };

export function claimProblems(result: Result, text: string): Problem[] {
  return claimsIn(result).flatMap(({ id, claim, sources }) => {
    if (sources.length === 0) return [{ id, claim, sentence: "", problem: "no source sentence" }];
    return sources.flatMap((source) => {
      const problem = sourceProblem(source, text);
      return problem ? [{ id, claim, sentence: source.text, problem }] : [];
    });
  });
}

/**
 * A slow-payment flag above one for earlier work or unlimited liability, by the
 * check each is filed under and, in case one is misfiled, by the planted clause
 * each one quotes.
 */
export function rankingProblems(result: AnalysisResult, { text, key }: Agreement): { slow: NumberedFlag; serious: NumberedFlag }[] {
  const flags = flagsIn(result);
  const planted = (wanted: (checkId: string) => boolean, flag: Flag) =>
    key.planted.some((risk) => wanted(checkFor(risk.riskType)) && touches(flag, text, risk.sentences));
  const isSlow = ({ flag }: NumberedFlag) => flag.checkId === SLOW_PAYMENT || (!isFixedCheck(flag.checkId) && planted((id) => id === SLOW_PAYMENT, flag) && !planted(isFixedCheck, flag));
  const isSerious = ({ flag }: NumberedFlag) => isFixedCheck(flag.checkId);
  const problems = [];
  for (const [i, slow] of flags.entries()) {
    const serious = isSlow(slow) && flags.slice(i + 1).find(isSerious);
    if (serious) problems.push({ slow, serious });
  }
  return problems;
}
const SLOW_PAYMENT = checkFor("Payment later than 30 days after invoice, or only once the client is paid");

/** What a question should have got: an answer, or being told the document doesn't say. Anything else is a failure. */
export function isExpected(result: QuestionResult): boolean {
  return result.outcome.ok && result.outcome.answer.outcome === (result.kind === "answerable" ? "answered" : "not-answered");
}

/** A High flag whose sentences the key gives no High risk for. */
export function highWithoutBasis(result: AnalysisResult, { text, key }: Agreement): NumberedFlag[] {
  const high = [...key.planted, ...key.acceptable].filter(({ severity }) => severity === "High");
  return flagsIn(result).filter(({ flag }) => flag.severity === "High" && !high.some(({ sentences }) => touches(flag, text, sentences)));
}

export type Score = {
  claims: number;
  sentences: number;
  claimProblems: Problem[];
  /** Planted unlimited liability and earlier work, every run. */
  fixed: Finding[];
  /** Every other planted risk, first run of each agreement. */
  others: Finding[];
  /** The same, every run. */
  othersEveryRun: Finding[];
  reasonable: { agreement: string; high: NumberedFlag[]; failed: boolean }[];
  highElsewhere: NumberedFlag[];
  questions: { result: QuestionResult; expected: boolean }[];
  /** Runs in which slow payment and a fixed check were both flagged, so that order could go wrong. */
  ranked: number;
  rankingProblems: { slow: NumberedFlag; serious: NumberedFlag }[];
  /** Analyses that ended in an error instead of a result. */
  errors: AnalysisResult[];
  severities: Record<Severity, number>;
};

export function score(results: Result[], agreements: Agreement[]): Score {
  const named = new Map(agreements.map((agreement) => [agreement.name, agreement]));
  const agreementOf = ({ agreement }: Result) => named.get(agreement)!;
  const analyses = results.filter((result) => result.kind === "analysis");
  const questions = results.filter((result) => result.kind !== "analysis");
  const findings = analyses.flatMap((result) => {
    const { key, text } = agreementOf(result);
    return key.planted.map((risk) => findRisk(risk, result, text));
  });
  const othersEveryRun = findings.filter(({ risk }) => !isFixedRisk(risk));
  const shown = results.flatMap(claimsIn);
  const firstRuns = analyses.filter(({ run }) => run === 1);
  const severities = { High: 0, Medium: 0, Low: 0 };
  for (const { flag } of firstRuns.flatMap(flagsIn)) severities[flag.severity]++;
  return {
    claims: shown.length,
    sentences: shown.reduce((sum, { sources }) => sum + sources.length, 0),
    claimProblems: results.flatMap((result) => claimProblems(result, agreementOf(result).text)),
    fixed: findings.filter(({ risk }) => isFixedRisk(risk)),
    others: othersEveryRun.filter(({ run }) => run === 1),
    othersEveryRun,
    reasonable: analyses.filter((result) => agreementOf(result).key.reasonable).map((result) => ({
      agreement: result.agreement,
      high: flagsIn(result).filter(({ flag }) => flag.severity === "High"),
      failed: !result.outcome.ok,
    })),
    highElsewhere: analyses.filter((result) => !agreementOf(result).key.reasonable).flatMap((result) => highWithoutBasis(result, agreementOf(result))),
    questions: questions.map((result) => ({ result, expected: isExpected(result) })),
    ranked: analyses.filter((result) => {
      const ids = flagsIn(result).map(({ flag }) => flag.checkId);
      return ids.includes(SLOW_PAYMENT) && FIXED_CHECKS.some(({ id }) => ids.includes(id));
    }).length,
    rankingProblems: analyses.flatMap((result) => rankingProblems(result, agreementOf(result))),
    errors: analyses.filter(({ outcome }) => !outcome.ok),
    severities,
  };
}
