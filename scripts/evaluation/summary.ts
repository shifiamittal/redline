import { callsIn, idOf, totalCost } from "./results.ts";
import type { QuestionResult, Result } from "./results.ts";
import { claimProblems, findRisk, flagsIn, isExpected } from "./score.ts";
import { checkFor } from "./set.ts";
import type { Agreement } from "./set.ts";

/** How the planted risks and reasonable agreements came out over every run, with each failure listed. */
export function describeRuns(results: Result[], agreements: Agreement[]): string {
  const named = new Map(agreements.map((agreement) => [agreement.name, agreement]));
  const runs = results.filter((result) => result.kind === "analysis").map((result) => ({ result, ...named.get(result.agreement)! }));
  const findings = runs.flatMap(({ result, key, text }) => key.planted.map((risk) => findRisk(risk, result, text)));
  const bans = findings.filter(({ risk }) => checkFor(risk.riskType) === "non-compete");
  const others = findings.filter((finding) => !bans.includes(finding));
  const right = (list: typeof findings) => `${list.filter(({ verdict }) => verdict === "right").length} of ${list.length}`;
  const reasonable = runs.filter(({ key }) => key.reasonable);
  const falseHigh = reasonable.flatMap(({ result }) => flagsIn(result)).filter(({ flag }) => flag.severity === "High");
  const leftOut = (list: typeof runs) => list.filter(({ result: { outcome } }) => outcome.ok && outcome.analysis.droppedClaims === "serious");
  const problems = runs.flatMap(({ result, text }) => claimProblems(result, text));

  return [
    `Analyses: ${runs.length}, errors: ${runs.filter(({ result }) => !result.outcome.ok).length}`,
    `Real bans shown as a High non-compete: ${right(bans)}`,
    `Other planted risks at the right severity: ${right(others)}`,
    `Reasonable agreements with a High flag: ${new Set(falseHigh.map(({ id }) => id.split("#")[0])).size} of ${reasonable.length} runs`,
    `"Something serious was left out": ${leftOut(runs).length} of ${runs.length} runs, ${leftOut(reasonable).length} of them reasonable`,
    `Claims whose sentence isn't in the agreement: ${problems.length}`,
    `Cost: $${totalCost(callsIn(results, null)).toFixed(4)}`,
    ...findings.filter(({ verdict }) => verdict !== "right").map(({ agreement, run, risk, verdict }) => `  ${agreement}/run-${run} ${risk.id}: ${verdict}`),
    ...falseHigh.map(({ id, flag }) => `  ${id} High under ${flag.checkId}: ${flag.claim}`),
    ...leftOut(runs).map(({ result }) => `  ${result.agreement}/run-${result.kind === "analysis" ? result.run : ""} left something serious out`),
  ].join("\n");
}

/** How many questions came out as they should, with each one that didn't. */
export function describeQuestions(results: Result[]): string {
  const questions = results.filter((result): result is QuestionResult => result.kind !== "analysis");
  const right = (kind: QuestionResult["kind"]) => {
    const asked = questions.filter((result) => result.kind === kind);
    return `${asked.filter(isExpected).length} of ${asked.length}`;
  };
  return [
    `Questions the agreement doesn't answer, met with "it does not say": ${right("unanswerable")}`,
    `Questions it does answer, answered: ${right("answerable")}`,
    `Cost: $${totalCost(callsIn(results, null)).toFixed(4)}`,
    ...questions.filter((result) => !isExpected(result)).flatMap((result) => {
      const { outcome } = result;
      const came = outcome.ok ? outcome.answer.outcome : `error (${outcome.reason})`;
      const claims = outcome.ok && outcome.answer.outcome === "answered" ? outcome.answer.claims : [];
      return [`  ${idOf(result)}: ${came}. "${result.question}"`, ...claims.map(({ claim }) => `    ${claim}`)];
    }),
  ].join("\n");
}
