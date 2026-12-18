import stored from "../sample/result.json" with { type: "json" };
import { isAnalysisOf } from "./analysis/check-analysis.ts";
import type { Analysis } from "./analysis/types.ts";
import { splitIntoBlocks } from "./text-layout.ts";

/** A paragraph of the agreement. `flag` is an index into the list of flags, worst first, or null. */
export type SampleClause = { number: string; text: string; flag: number | null };

export type Sample = {
  /** The day the analysis was run, as YYYY-MM-DD. */
  madeOn: string;
  title: string;
  parties: string;
  clauses: SampleClause[];
  analysis: Analysis;
};

/**
 * Lays a stored result out for the landing page. It throws instead of showing
 * part of one, so a result that fails the source check, or that the page has no
 * room to show truthfully, stops the build.
 */
export function readSample({ madeOn, text, analysis }: { madeOn: string; text: string; analysis: unknown }): Sample {
  if (!isAnalysisOf(text, analysis)) throw new Error("The stored sample isn't a whole analysis of its own agreement.");
  if (analysis.droppedClaims !== "none") throw new Error("The stored sample left a flag out, and the landing page has nowhere to say so.");

  const [title = "", parties = "", ...rest] = splitIntoBlocks(text).map(({ start, end }) => text.slice(start, end));
  const clauses = rest.map((block): SampleClause => {
    const [, number, words] = /^(\d+\.\d+)\s+(.+)$/s.exec(block) ?? [];
    if (!number || !words) throw new Error(`The sample has a paragraph with no clause number: ${block}`);
    return { number, text: words, flag: null };
  });
  for (const [index, flag] of analysis.flags.entries()) {
    const clause = clauses.find((clause) => flag.sources.length === 1 && clause.text === flag.sources[0]!.text);
    if (!clause || clause.flag !== null) throw new Error(`The landing page needs one flag to a clause, resting on the whole of it. This one differs: ${flag.gist}`);
    clause.flag = index;
  }
  return { madeOn, title, parties, clauses, analysis };
}

/** What the landing page shows: one real analysis of an invented agreement, stored by `npm run sample`. */
export const SAMPLE: Sample = readSample(stored);

/** The number of the clause that a check flagged, if it flagged one. */
export function clauseFlaggedBy({ clauses, analysis }: Sample, checkId: string): string | undefined {
  return clauses.find(({ flag }) => flag !== null && analysis.flags[flag]!.checkId === checkId)?.number;
}
