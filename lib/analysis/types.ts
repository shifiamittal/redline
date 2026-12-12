import type { Severity } from "./red-lines.ts";
import type { SourceSentence } from "./source-check.ts";

export type { Severity, SourceSentence };

/** A risk, with every sentence it rests on. Each one was found word for word. */
export type Flag = {
  /** The fixed check or red line it came under, or "other". */
  checkId: string;
  severity: Severity;
  /** A few words, for where there's no room for the claim. */
  gist: string;
  /** What the sentences say. */
  claim: string;
  /** What the sentences don't cover. About them only, never about the whole document. */
  notCovered: string | null;
  /** What the risk depends on, when that is the person's own situation. */
  dependsOn: string | null;
  sources: SourceSentence[];
};

export type Analysis = {
  /** Worst first. Within a severity, fixed checks and then the order of the document. */
  flags: Flag[];
  /**
   * Whether a claim was left out because it couldn't be backed by a sentence, and
   * whether any that were would have been High or Medium. Nothing else about a
   * dropped claim is told to anyone.
   */
  droppedClaims: "none" | "minor" | "serious";
  /** No High or Medium flag was returned, dropped ones included. */
  noSeriousRisks: boolean;
  /** The fixed checks and red lines that were run, in order. */
  checks: { id: string; text: string }[];
  /** The person didn't say this is a freelance agreement, which is all Redline is tuned for. */
  untuned: boolean;
};

export const FREELANCE_ANSWERS = ["yes", "no", "not-sure"] as const;
/** The person's answer to "Is this a freelance agreement?". */
export type FreelanceAnswer = (typeof FREELANCE_ANSWERS)[number];

export type DocumentInput = {
  /** Exactly what was read from the file or pasted. */
  text: string;
  freelanceAgreement: FreelanceAnswer;
};

/**
 * The longest document accepted, in characters. Far less than the model can
 * hold, because it can finish normally, leave risks out and give no sign of it.
 * That happened at 93,000 characters, and also at 34,000 when a contract repeated
 * the same clauses in several parts. Run `npm run smoke` on long documents before
 * raising this.
 */
export const MAX_DOCUMENT_LENGTH = 60_000;

/** For a person whose document is over the limit. */
export const TOO_LONG =
  "That document is too long for Redline to check in full, so it hasn't been checked. The limit is 60,000 characters, which is about 20 pages.";
