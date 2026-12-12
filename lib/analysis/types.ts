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

/** The longest document accepted, in characters. About 60 pages. */
export const MAX_DOCUMENT_LENGTH = 200_000;
