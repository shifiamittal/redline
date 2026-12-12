import type { SourceSentence } from "./source-check.ts";

export type { SourceSentence };

/** A risk, with every sentence it rests on. Each one was found word for word. */
export type Flag = { claim: string; sources: SourceSentence[] };

export type Analysis = {
  flags: Flag[];
  /** True when something was left out because a sentence could not be found. */
  claimsDropped: boolean;
};

export type DocumentInput = {
  /** Exactly what was read from the file or pasted. */
  text: string;
  /** What the person said it is. Absent when they weren't asked. */
  freelanceAgreement?: boolean | undefined;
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
