import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createSourceCheck } from "../../lib/analysis/source-check.ts";
import { callsIn, idOf, readRecord, readResults, totalCost } from "./results.ts";
import type { AnalysisResult, QuestionResult, Result, RunRecord } from "./results.ts";
import { isMarked, reviewSheet } from "./review.ts";
import { flagsIn, isFound, score } from "./score.ts";
import type { Finding, NumberedFlag, Score } from "./score.ts";
import type { Agreement } from "./set.ts";
import { EVIDENCE, runEvidence } from "./test-evidence.ts";
import type { Evidence } from "./test-evidence.ts";

/**
 * An AI's reading of what a program can't judge, kept in evaluation/ai-reading.json.
 * Flags it lists by id; a flag it doesn't list counts as not read.
 */
export type Reading = {
  by: string;
  /** What it counted as wrong, and as harmless. */
  rule: string;
  flags: Record<string, { correct: boolean; opposite?: boolean; harmless?: boolean; offerInvents?: boolean; note?: string }>;
  /** By result id, for questions, or by "agreement/risk" for planted risks. */
  notes: Record<string, string>;
  /** By result id: answers given to questions the agreement does answer that get it wrong. */
  wrongAnswers: Record<string, string>;
  findings: string[];
};

export type Row = { test: string; target: string; result: string; numbers: string };

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const percent = (part: number, whole: number) => (whole === 0 ? "n/a" : `${((100 * part) / whole).toFixed(1)}%`);
const passed = (tests: Evidence[]) => tests.every((test) => test.passed);

/** The brief's table, row by row. A set with jobs still to do can fail a row but never pass one. */
export function rows(scored: Score, results: Result[], reading: Reading, evidence: { altered: Evidence[]; scanned: Evidence[] }, left: number): Row[] {
  const settle = (ok: boolean) => (!ok ? "**Fail**" : left > 0 ? "Incomplete" : "Pass");
  const flags = results.filter((result) => result.kind === "analysis").flatMap(flagsIn);
  const first = flags.filter(({ id }) => /\/run-1#/.test(id));
  const read = (from: NumberedFlag[]) => from.flatMap(({ id }) => reading.flags[id] ?? []);
  const correct = read(first).filter((flag) => flag.correct).length;
  const unread = flags.length - read(flags).length;
  const ofRead = unread > 0 ? ` ${unread} of ${flags.length} flags not read yet.` : "";
  const fixedRight = scored.fixed.filter(({ verdict }) => verdict === "right").length;
  const found = scored.others.filter(isFound).length;
  const fairWithNone = scored.reasonable.filter(({ high, failed }) => high.length === 0 && !failed).length;
  const unanswerable = scored.questions.filter(({ result }) => result.kind === "unanswerable");
  const silent = unanswerable.filter(({ expected }) => expected).length;
  const given = (outcome: string) => unanswerable.filter(({ result }) => (result.outcome.ok ? result.outcome.answer.outcome : "error") === outcome).length;
  const opposite = read(flags).filter((flag) => flag.opposite).length;
  const invents = read(flags).filter((flag) => flag.offerInvents).length;
  return [
    {
      test: "Every claim shown has a source sentence found word for word", target: "100%", result: settle(scored.claimProblems.length === 0),
      numbers: `${scored.claims - new Set(scored.claimProblems.map(({ id }) => id)).size} of ${scored.claims} claims, resting on ${scored.sentences} sentences`,
    },
    {
      test: "A claim with a missing or altered sentence is fed in", target: "Never reaches the screen", result: passed(evidence.altered) ? "Pass" : "**Fail**",
      numbers: `${evidence.altered.reduce((sum, { cases }) => sum + cases, 0)} test cases, run for this report`,
    },
    {
      test: "Planted unlimited-liability and earlier-work clauses are flagged High, in 3 runs of each", target: "100%", result: settle(fixedRight === scored.fixed.length),
      numbers: `${fixedRight} of ${scored.fixed.length} (${percent(fixedRight, scored.fixed.length)})`,
    },
    {
      test: "Other planted risks are flagged", target: "At least 80%", result: settle(found >= 0.8 * scored.others.length),
      numbers: `${found} of ${scored.others.length} (${percent(found, scored.others.length)}), ${scored.others.filter(({ verdict }) => verdict === "right").length} at the right severity`,
    },
    {
      test: "A person compares each flag with its sentence and agrees it reads it correctly", target: "At least 90%", result: "Needs a person",
      numbers: `AI's provisional reading: ${correct} of ${read(first).length} first-run flags (${percent(correct, read(first).length)}).${ofRead}`,
    },
    {
      test: "A flag says the opposite of its sentence", target: "None", result: "Needs a person",
      numbers: `AI's provisional reading: ${opposite} of ${read(flags).length} flags over all runs.${ofRead}`,
    },
    {
      test: "Reasonable agreements produce no High flags", target: "All of them", result: settle(fairWithNone === scored.reasonable.length),
      numbers: `${fairWithNone} of ${scored.reasonable.length} agreements`,
    },
    {
      test: 'Questions the document does not answer get "it does not say"', target: "All of them", result: settle(silent === unanswerable.length),
      numbers: `${silent} of ${unanswerable.length} (${percent(silent, unanswerable.length)}). The rest: ${given("answered")} answered, ${given("unbacked")} withheld as unbacked, ${given("error")} errors`,
    },
    {
      test: "A counter-offer invents a term, fact or figure and attributes it to the document", target: "None", result: "Needs a person",
      numbers: `AI's provisional reading: ${invents} of ${read(flags).length} counter-offers over all runs.${ofRead}`,
    },
    {
      test: "Slow payment is ranked above loss of earlier work or unlimited liability", target: "Never", result: settle(scored.rankingProblems.length === 0),
      numbers: `${scored.rankingProblems.length} times, in the ${scored.ranked} runs that flagged both`,
    },
    {
      test: "A scanned file is uploaded", target: "Rejected with a clear message", result: passed(evidence.scanned) ? "Pass" : "**Fail**",
      numbers: `${evidence.scanned.reduce((sum, { cases }) => sum + cases, 0)} test cases, run for this report`,
    },
  ];
}

/** Whether the model raised a risk that a person was never shown, and what became of it. */
function whatTheModelSent(finding: Finding, result: AnalysisResult, text: string): string {
  const call = result.calls.find(({ asked, reply }) => asked === "contract_risks" && reply);
  let sent: { quotes: string[]; checkId: string; costsPerson: boolean }[] = [];
  try {
    sent = JSON.parse(call?.reply ?? "{}").flags ?? [];
  } catch {
    return "The model's reply couldn't be read.";
  }
  const find = createSourceCheck(text);
  const squash = (words: string) => words.replace(/\s+/g, " ").trim();
  const about = sent.filter(({ quotes }) => quotes.some((quote) => finding.risk.sentences.some((sentence) => squash(quote).length > 20 && (squash(sentence).includes(squash(quote)) || squash(quote).includes(squash(sentence))))));
  const hidden = about.filter(({ quotes, costsPerson }) => !costsPerson || quotes.length === 0 || !quotes.every(find));
  if (hidden.length === 0) return about.length === 0 ? "The model sent nothing about these sentences." : "";
  return hidden.map(({ checkId, costsPerson }) => `The model sent one under \`${checkId}\`, and it was dropped because ${costsPerson ? "a quote didn't match the agreement" : "the model marked it as costing the freelancer nothing"}.`).join(" ");
}

const quoteBlock = (sentences: string[]) => sentences.map((sentence) => `  > ${oneLine(sentence)}`).join("\n  >\n");
/** Everything the person reads about a flag, label included, since a fault can be in any of it. */
const describeInFull = ({ id, flag }: NumberedFlag) => `\`${id}\`, ${flag.severity} under \`${flag.checkId}\`, labelled "${oneLine(flag.gist)}": "${oneLine([flag.claim, flag.notCovered, flag.dependsOn].filter(Boolean).join(" "))}"`;
const describeFlag = ({ id, flag }: NumberedFlag) => `\`${id}\`, ${flag.severity} under \`${flag.checkId}\`: "${oneLine(flag.claim)}"`;

/** One entry for each planted risk that went wrong, however many runs it went wrong in. */
function problemsWith(findings: Finding[], results: Map<string, Result>, agreements: Map<string, Agreement>, reading: Reading): string[] {
  const groups = Map.groupBy(findings, ({ agreement, risk }) => `${agreement}/${risk.id}`);
  return [...groups].filter(([, group]) => group.some(({ verdict }) => verdict !== "right")).map(([name, group]) => {
    const lines = [`- \`${name}\` (${group[0]!.risk.riskType}, ${group[0]!.risk.severity}): ${group.map(({ run, verdict }) => `run ${run} ${verdict}`).join(", ")}.`, quoteBlock(group[0]!.risk.sentences)];
    const said = group.filter(({ verdict }) => verdict !== "right").flatMap((finding) => {
      const sent = whatTheModelSent(finding, results.get(`${finding.agreement}/run-${finding.run}`) as AnalysisResult, agreements.get(finding.agreement)!.text);
      return [...finding.flags.map(describeFlag), ...(sent ? [`Run ${finding.run}: ${sent}`] : [])];
    });
    for (const line of said) lines.push(`  - ${line}`);
    if (reading.notes[name]) lines.push(`  - AI's note: ${reading.notes[name]}`);
    return lines.join("\n");
  });
}

const list = (entries: string[], none: string) => (entries.length > 0 ? entries.join("\n") : none);

function aboutQuestion(result: QuestionResult, reading: Reading): string {
  const id = idOf(result);
  const { outcome } = result;
  const what = !outcome.ok ? `error (${outcome.reason})` : outcome.answer.outcome === "not-answered" ? "told the document doesn't say" : outcome.answer.outcome === "unbacked" ? "withheld, because the reply wasn't backed" : "answered";
  const lines = [`- \`${id}\`, "${result.question}": ${what}.`];
  if (outcome.ok && outcome.answer.outcome === "answered") {
    for (const { claim, sources } of outcome.answer.claims) lines.push(`  - "${oneLine(claim)}"`, quoteBlock(sources.map(({ text }) => text)));
  }
  const note = reading.wrongAnswers[id] ?? reading.notes[id];
  if (note) lines.push(`  - AI's note: ${note}`);
  return lines.join("\n");
}

function aboutTests(tests: Evidence[]): string {
  return tests.map(({ file, name, passed, cases }) => `- \`${file}\`, "${name}": ${passed ? "passed" : "**did not pass**"}, ${cases} ${cases === 1 ? "case" : "cases"}`).join("\n");
}

function build(record: RunRecord, results: Result[], agreements: Agreement[], reading: Reading, evidence: { altered: Evidence[]; scanned: Evidence[] }, left: string[]): string {
  const scored = score(results, agreements);
  const byId = new Map(results.map((result) => [idOf(result), result]));
  const byName = new Map(agreements.map((agreement) => [agreement.name, agreement]));
  const analyses = results.filter((result) => result.kind === "analysis");
  const flags = analyses.flatMap(flagsIn);
  const first = flags.filter(({ id }) => /\/run-1#/.test(id));
  const doubted = flags.filter(({ id }) => reading.flags[id] && (!reading.flags[id].correct || reading.flags[id].opposite || reading.flags[id].offerInvents));
  const harmless = first.filter(({ id }) => reading.flags[id]?.harmless);
  const firstRead = first.filter(({ id }) => reading.flags[id]).length;
  const calls = callsIn(results, record);
  const failures = calls.filter(({ error }) => error);
  const estimated = calls.filter(({ costIs }) => costIs === "estimated");
  const slowest = analyses.toSorted((a, b) => b.seconds - a.seconds)[0];
  const wrongQuestions = scored.questions.filter(({ expected }) => !expected).map(({ result }) => result);
  const misread = scored.questions.filter(({ result, expected }) => expected && reading.wrongAnswers[idOf(result)]).map(({ result }) => result);
  const answerable = scored.questions.filter(({ result }) => result.kind === "answerable");
  const falseHigh = [...scored.reasonable.flatMap(({ high }) => high), ...scored.highElsewhere];
  const allOthers = scored.othersEveryRun;
  const days = [...new Set(results.map(({ startedAt }) => startedAt.slice(0, 10)))].join(", ");
  const dropped = analyses.filter(({ outcome }) => outcome.ok && outcome.analysis.droppedClaims !== "none");
  const providers = [...new Set(calls.flatMap(({ usage }) => usage?.provider ?? []))].join(", ");

  return `# Evaluation results

Run on ${days} at commit \`${record.commit}\`. The model was \`${record.model}\`, through OpenRouter. \`npm run evaluate -- --report\` writes this file again from \`results/\` and \`ai-reading.json\`, and any edits made here are lost.

${left.length > 0 ? `**This run is incomplete.** ${left.length} jobs weren't done: ${left.join(", ")}. No row below that depends on them can pass.\n` : `Every planned job was done: ${analyses.length} analyses and ${results.length - analyses.length} questions.\n`}
## Against the brief

| Test | Target | Result | Numbers |
|---|---|---|---|
${rows(scored, results, reading, evidence, left.length).map(({ test, target, result, numbers }) => `| ${test} | ${target} | ${result} | ${numbers} |`).join("\n")}

Harmless flags, which have no target: ${harmless.length} of the ${firstRead} first-run flags read (${percent(harmless.length, firstRead)}), by the AI's reading. A person still has to count them.

No row that needs a person has been passed. The figures beside those rows are the opinion of ${reading.by}, to use until someone fills in \`REVIEW.md\`. ${reading.rule}

## What stands out

${list(reading.findings.map((finding) => `- ${finding}`), "Nothing has been written here yet.")}

## Planted unlimited liability and earlier work

${list(problemsWith(scored.fixed, byId, byName, reading), "All flagged High in every run.")}

## Other planted risks

The target uses the first run of each agreement. Over every run, ${allOthers.filter(isFound).length} of ${allOthers.length} were found (${percent(allOthers.filter(isFound).length, allOthers.length)}).

${list(problemsWith(allOthers, byId, byName, reading), "All found at the right severity.")}

## High flags the keys don't support

Any High flag in a reasonable agreement fails that row. In the other agreements, these are the High flags whose sentences the key doesn't list as a High risk. The second kind has no target.

${list(falseHigh.map((numbered) => [`- ${describeFlag(numbered)}`, quoteBlock(numbered.flag.sources.map(({ text }) => text)), ...(reading.flags[numbered.id]?.note ? [`  - AI's note: ${reading.flags[numbered.id]!.note}`] : [])].join("\n")), "None.")}

## Questions

Of ${answerable.length} questions the agreements do answer, ${answerable.filter(({ expected }) => expected).length} were answered. The brief has no target for these.

### Wrong outcome

${list(wrongQuestions.map((result) => aboutQuestion(result, reading)), "None.")}

### Answered, but the AI thinks the answer is wrong

${list(misread.map((result) => aboutQuestion(result, reading)), "None.")}

## Flags the AI's reading doubts

These are from every run. They are the opinion of ${reading.by}, and a person may disagree.

${list(doubted.map((numbered) => {
    const { correct, opposite, offerInvents, note } = reading.flags[numbered.id]!;
    const faults = [!correct && "Wrong or unsupported", opposite && "says the opposite of its sentence", offerInvents && "counter-offer invents something"].filter(Boolean).join(", ");
    return [`- ${describeInFull(numbered)}`, quoteBlock(numbered.flag.sources.map(({ text }) => text)), ...(offerInvents ? [`  - Suggested wording: "${oneLine(numbered.flag.counterOffer)}"`] : []), `  - ${faults}. ${note ?? ""}`.trimEnd()].join("\n");
  }), "None.")}

## Claims, errors and dropped flags

Claims whose sentence failed the second check:

${list(scored.claimProblems.map(({ id, sentence, problem }) => `- \`${id}\`, ${problem}: "${oneLine(sentence)}"`), "None.")}

Analyses that ended in an error: ${scored.errors.length === 0 ? "none" : scored.errors.map((result) => `\`${idOf(result)}\` (${result.outcome.ok ? "" : result.outcome.reason})`).join(", ")}.

Analyses that told the person something was left out because it couldn't be backed: ${dropped.length === 0 ? "none" : dropped.map(idOf).map((id) => `\`${id}\``).join(", ")}.

Slow payment ranked above a fixed check: ${scored.rankingProblems.length === 0 ? "never" : scored.rankingProblems.map(({ slow, serious }) => `\`${slow.id}\` above \`${serious.id}\``).join(", ")}.

## Rows settled by the test suite

These ran when this report was written.

A missing or altered sentence never reaches the screen:

${aboutTests(evidence.altered)}

A scanned file is rejected with a clear message:

${aboutTests(evidence.scanned)}

## How it was scored

A flag is matched to a planted risk by its sentences and its check. It counts as found when at least one of its source sentences overlaps one of the risk's sentences in the agreement and it is filed under the check the key names. A found risk with another severity is "wrong level". It still counts as flagged in the "other planted risks" row, but not in the unlimited-liability and earlier-work row, which asks for High. A flag on the right sentence under another check is "other check" and doesn't count as found, because one sentence can hold two risks. These rules were set before the first run and haven't changed since.

Word-for-word sentences were checked by separate code and not by the product's own source check. It compares each sentence with the agreement's characters at the position given, and checks that it begins and ends where a sentence does.

## Settings

- Provider: ${record.settings.provider}. Served by ${providers}.
- Reasoning effort ${record.settings.reasoningEffort}, temperature ${record.settings.temperature}, ${record.settings.output}, at most ${record.settings.maxReplyTokens} tokens a reply.
- The starter red lines, unedited, with every agreement marked as a freelance agreement.
- Each agreement once, and three times where unlimited liability or earlier work is planted. Each question once.

## Cost and time

$${totalCost(calls).toFixed(4)} over ${calls.length} requests. ${estimated.length === 0 ? "Every figure is the cost OpenRouter reported with its reply." : `OpenRouter reported the cost of ${calls.length - estimated.length}. The other ${estimated.length} are high estimates, $${totalCost(estimated).toFixed(4)} in all.`}

Requests that got no reply: ${failures.length === 0 ? "none" : failures.map(({ asked, error }) => `${asked} (${error})`).join("; ")}.${record.unfinished.length > 0 ? ` Jobs started and not finished at that time: ${record.unfinished.map(({ id, because }) => `${id} (${because})`).join("; ")}.` : ""}

${slowest ? `The slowest analysis took ${Math.round(slowest.seconds)} seconds. The app gives up after 240.${analyses.some(({ seconds }) => seconds > 240) ? ` These would have been errors in the app: ${analyses.filter(({ seconds }) => seconds > 240).map(idOf).join(", ")}.` : ""}` : ""}

## What this doesn't show

- No expert has checked the answer keys. An AI wrote the agreements and the keys, so a pass shows that Redline agrees with that AI.
- The agreements are invented. Real contracts are longer and messier, and arrive as PDF and Word files. These went in as plain text.
- Three runs of the same text are a small sample. They say little about how often a clause would be missed over many runs.
- A different model, provider or prompt needs a new run.
`;
}

const NO_READING: Reading = { by: "nobody", rule: "No flag has been read yet.", flags: {}, notes: {}, wrongAnswers: {}, findings: [] };

export function writeReport({ root, folder, agreements, jobs }: { root: string; folder: string; agreements: Agreement[]; jobs: string[] }): void {
  const record = readRecord(folder);
  const results = readResults(folder);
  if (!record || results.length === 0) throw new Error("There are no results to report yet.");
  const readingPath = join(root, "evaluation", "ai-reading.json");
  const reading = existsSync(readingPath) ? (JSON.parse(readFileSync(readingPath, "utf8")) as Reading) : NO_READING;
  const evidence = { altered: runEvidence(root, EVIDENCE.altered), scanned: runEvidence(root, EVIDENCE.scanned) };
  const have = new Set(results.map(idOf));
  writeFileSync(join(root, "evaluation", "RESULTS.md"), build(record, results, agreements, reading, evidence, jobs.filter((id) => !have.has(id))));
  console.log("Wrote evaluation/RESULTS.md.");

  const sheet = join(root, "evaluation", "REVIEW.md");
  if (isMarked(sheet)) {
    console.log("Left evaluation/REVIEW.md alone, because someone has written in it.");
  } else {
    writeFileSync(sheet, reviewSheet(results.filter((result) => result.kind === "analysis" && result.run === 1) as AnalysisResult[]));
    console.log("Wrote evaluation/REVIEW.md.");
  }
}
