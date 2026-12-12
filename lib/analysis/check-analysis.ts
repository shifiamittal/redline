import { unsupportedFigures } from "./figure-check.ts";
import { OTHER, SEVERITIES } from "./red-lines.ts";
import type { Severity } from "./red-lines.ts";
import { createSourceCheck } from "./source-check.ts";
import type { SourceSentence } from "./source-check.ts";
import type { Analysis } from "./types.ts";

/**
 * Whether this is a whole analysis of this text, for one that came from outside:
 * the network, or a saved row. It runs the source check again on every sentence.
 * One bad part refuses all of it, because what was left could pass for the full
 * result, or for a contract with nothing wrong in it.
 */
export function isAnalysisOf(text: string, value: unknown): value is Analysis {
  if (!isRecord(value) || !isRecord(value.summary)) return false;
  const { summary, flags, checks, droppedClaims, noSeriousRisks, untuned } = value;
  const findSentence = createSourceCheck(text);
  const areSources = (sources: unknown): sources is SourceSentence[] =>
    Array.isArray(sources) && sources.length > 0 && sources.every((source) => {
      const found = isRecord(source) && typeof source.text === "string" ? findSentence(source.text) : null;
      return found !== null && found.start === source.start && found.end === source.end && found.text === source.text;
    });

  if (!Array.isArray(checks) || checks.length === 0 || !checks.every((check) => isRecord(check) && isWords(check.id) && isWords(check.text))) return false;
  const ids = new Set(checks.map(({ id }) => id));
  if (ids.size !== checks.length) return false;

  return (
    Array.isArray(flags) && flags.every((flag) =>
      isRecord(flag) &&
      (ids.has(flag.checkId) || flag.checkId === OTHER) &&
      (flag.alsoUnder === undefined || (Array.isArray(flag.alsoUnder) && flag.alsoUnder.every((id) => ids.has(id)))) &&
      SEVERITIES.includes(flag.severity as Severity) &&
      isWords(flag.gist) && isWords(flag.claim) && isWords(flag.counterOffer) &&
      isWordsOrNull(flag.notCovered) && isWordsOrNull(flag.dependsOn) &&
      areSources(flag.sources)) &&
    // Worst first.
    flags.every(({ severity }, i) => i === 0 || SEVERITIES.indexOf(flags[i - 1].severity) <= SEVERITIES.indexOf(severity)) &&
    ["none", "minor", "serious"].includes(droppedClaims as string) &&
    noSeriousRisks === (droppedClaims !== "serious" && flags.every(({ severity }) => severity === "Low")) &&
    typeof untuned === "boolean" &&
    typeof summary.someDropped === "boolean" &&
    Array.isArray(summary.points) && summary.points.every((point) =>
      isRecord(point) && isWords(point.claim) && areSources(point.sources) &&
      unsupportedFigures(point.claim, point.sources.map((source) => source.text)).length === 0)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWords(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isWordsOrNull(value: unknown): value is string | null {
  return value === null || isWords(value);
}
