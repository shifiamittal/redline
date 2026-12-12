import { existsSync, readFileSync } from "node:fs";
import type { AnalysisResult } from "./results.ts";
import { flagsIn } from "./score.ts";

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Every flag from the first run of each agreement, with its sentence and boxes for a person to mark. */
export function reviewSheet(firstRuns: AnalysisResult[]): string {
  const flags = firstRuns.flatMap(flagsIn).length;
  const lines = [
    "# Review sheet",
    "",
    `These are the ${flags} flags Redline raised on the first run of each agreement. Three targets in \`PRD.md\`, and the count of harmless flags, need a person to compare each flag with its sentence.`,
    "",
    "Read the sentence first, then the claim. Put an `x` in the boxes that apply:",
    "",
    "- agree: the claim reads its sentence correctly.",
    "- disagree: the claim gets its sentence wrong or adds something to it.",
    "- opposite: the claim says the opposite of its sentence. Mark disagree too.",
    "- harmless: the sentence wouldn't cost a freelancer anything worth a warning. You can agree with a claim and still mark it harmless.",
    "- offer invents: the suggested wording says something is already agreed, or already in the contract, when it isn't. A new term that is only being proposed is fine.",
    "",
    "An AI's reading of the same flags is in `RESULTS.md`. Mark yours before you look at it.",
    "",
    "Reviewer:",
    "",
    "Background:",
    "",
    "Date:",
  ];
  for (const result of firstRuns) {
    lines.push("", `## ${result.agreement}`, "", `The whole agreement is in \`agreements/${result.agreement}.txt\`.`);
    if (!result.outcome.ok) {
      lines.push("", `The analysis ended in an error (${result.outcome.reason}), so there are no flags.`);
      continue;
    }
    const numbered = flagsIn(result);
    if (numbered.length === 0) lines.push("", "No flags.");
    for (const [i, { flag }] of numbered.entries()) {
      lines.push("", `### ${result.agreement.slice(0, 2)}.${i + 1} ${flag.severity}: ${flag.gist}`, "");
      for (const { text } of flag.sources) lines.push(`> ${oneLine(text)}`, ">");
      lines.pop();
      lines.push("", `Claim: ${oneLine([flag.claim, flag.notCovered, flag.dependsOn].filter(Boolean).join(" "))}`);
      lines.push("", `Suggested wording: ${oneLine(flag.counterOffer)}`);
      lines.push("", "[ ] agree  [ ] disagree  [ ] opposite  [ ] harmless  [ ] offer invents", "", "Comment:");
    }
  }
  return `${lines.join("\n")}\n`;
}

/** Whether someone has started filling a sheet in, so it must not be written over. */
export function isMarked(path: string): boolean {
  if (!existsSync(path)) return false;
  return /\[[^\]\s]\]|^(?:Comment|Reviewer|Background|Date):[^\S\n]*\S/m.test(readFileSync(path, "utf8"));
}
