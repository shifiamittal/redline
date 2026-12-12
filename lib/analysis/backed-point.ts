import { isListOfText, isObjectWith, isWords, objectSchema } from "./ask-model.ts";
import { unsupportedFigures } from "./figure-check.ts";
import { findEvery } from "./source-check.ts";
import type { SourceSentence } from "./source-check.ts";
import type { SummaryPoint } from "./types.ts";

/** A claim that isn't a risk, as the model is asked for it. Its quotes are unproven until checked. */
export type ModelPoint = {
  quotes: string[];
  /** Sentences that set a date or amount the quotes only name. Asked for apart, or the model gives the date without them. */
  definitions: string[];
  claim: string;
};

const LIST_OF_TEXT = { type: "array", items: { type: "string" } };
export const POINT_SCHEMA = objectSchema({
  quotes: LIST_OF_TEXT,
  definitions: LIST_OF_TEXT,
  claim: { type: "string" },
} satisfies Record<keyof ModelPoint, unknown>);

export function isModelPoint(value: unknown): value is ModelPoint {
  return isObjectWith(value, "quotes", "definitions", "claim") && isListOfText(value.quotes) && isListOfText(value.definitions) && isWords(value.claim);
}

/** The point as a person may see it, or null unless its every sentence is in the document and its every figure is in those sentences. */
export function backPoint({ quotes, definitions, claim }: ModelPoint, findSentence: (quote: string) => SourceSentence | null): SummaryPoint | null {
  const sources = quotes.length > 0 ? findEvery(findSentence, [...quotes, ...definitions]) : null;
  if (!sources || unsupportedFigures(claim, sources.map(({ text }) => text)).length > 0) return null;
  return { claim: claim.trim(), sources };
}
