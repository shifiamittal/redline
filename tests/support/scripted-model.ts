import type { Model, ModelReply, ModelRequest } from "../../lib/analysis/model.ts";
import { modelFlag } from "./model-flag.ts";
import type { ModelFlag } from "./model-flag.ts";

/** One summary point as the model sends it. */
export type ModelPoint = { quotes: string[]; definitions: string[]; claim: string };
/** One counter-offer as the model sends it. `flag` is the number the flag was given in the request. */
export type ModelOffer = { flag: number; wording: string };

/** An answer to a question as the model sends it. */
export type ModelAnswer = { coverage: string; unanswered?: string[]; claims: Partial<ModelPoint>[] };

/** What a set of whole sentences says, as the model sends it. */
export type ModelEntry = Omit<ModelFlag, "quotes"> & { entry: number };

type Script = {
  flags?: Partial<ModelFlag>[];
  /** What it makes of whole sentences it first quoted only pieces of, one for each set. */
  entries?: Partial<ModelEntry>[];
  points?: Partial<ModelPoint>[];
  /** The person's own red lines, by their words, that it says no sentence fits when it is asked again. */
  unfit?: string[];
  /** One list for each time counter-offers are asked for. Past the end, every flag gets plain wording. */
  offers?: ModelOffer[][];
  answer?: ModelAnswer;
  /** Replaces parts of one whole reply, for a test about a reply that went wrong. */
  flagsReply?: Partial<ModelReply>;
  summaryReply?: Partial<ModelReply>;
  offersReply?: Partial<ModelReply>;
  answerReply?: Partial<ModelReply>;
  matchesReply?: Partial<ModelReply>;
};

export const flagsText = (...flags: Partial<ModelFlag>[]) => JSON.stringify({ flags: flags.map(modelFlag) });
const modelPoint = (point: Partial<ModelPoint>): ModelPoint => ({ quotes: [], definitions: [], claim: "A point.", ...point });
export const pointsText = (...points: Partial<ModelPoint>[]) => JSON.stringify({ points: points.map(modelPoint) });
export const answerText = ({ coverage, unanswered = [], claims }: ModelAnswer) => JSON.stringify({ coverage, unanswered, claims: claims.map(modelPoint) });
export const offersText = (...offers: ModelOffer[]) => JSON.stringify({ offers });
export const plainWording = (flag: number) => `Suggested wording number ${flag}.`;

export function entriesText(...entries: Partial<ModelEntry>[]): string {
  return JSON.stringify({ entries: entries.map((entry, i) => {
    const { quotes: _, ...said } = modelFlag(entry);
    return { entry: i + 1, ...said };
  }) });
}

export const asksForReread = (request: ModelRequest) => request.schema.name === "contract_sentences";
export const asksForSummary = (request: ModelRequest) => request.schema.name === "contract_summary";
export const asksForAnswer = (request: ModelRequest) => request.schema.name === "contract_answer";
export const asksForMatches = (request: ModelRequest) => request.schema.name === "red_line_matches";
export const asksForOffers = (request: ModelRequest) => request.schema.name === "counter_offers";

/** Each flag a request wants a counter-offer for, as the model is told about it. */
export function flagsAskedAbout(request: ModelRequest): { flag: number; sentences: string[] }[] {
  return request.messages[1]!.content.split("\n").filter((line) => line.startsWith('{"flag":')).map((line) => JSON.parse(line));
}

/** Each match a request wants a second opinion on, as the model is told about it. */
export function matchesAskedAbout(request: ModelRequest): { pair: number; redLine: string; sentences: string[] }[] {
  return request.messages[1]!.content.split("\n").filter((line) => line.startsWith('{"pair":')).map((line) => JSON.parse(line));
}

/**
 * A model that gives these replies, whatever the document says. An analysis asks
 * it for the flags and the summary, then for a counter-offer to each flag shown.
 * A question asks it once, for an answer.
 */
export function scriptedModel({ flags = [], entries = [], points = [], offers = [], unfit = [], answer = { coverage: "none", claims: [] }, flagsReply, summaryReply, offersReply, answerReply, matchesReply }: Script = {}): Model {
  let asked = 0;
  return async (request) => {
    if (asksForSummary(request)) return { text: pointsText(...points), finishReason: "stop", ...summaryReply };
    if (asksForAnswer(request)) return { text: answerText(answer), finishReason: "stop", ...answerReply };
    if (asksForMatches(request)) {
      const matches = matchesAskedAbout(request).map(({ pair, redLine }) => ({ pair, reading: "What it says.", fits: !unfit.includes(redLine) }));
      return { text: JSON.stringify({ matches }), finishReason: "stop", ...matchesReply };
    }
    // The model is made to send this field whenever it's asked for, as the real one is.
    const own = JSON.stringify(request.schema).includes('"ownRedLines"') && { ownRedLines: [] };
    if (asksForReread(request)) return { text: entriesText(...entries.map((entry) => ({ ...own, ...entry }))), finishReason: "stop" };
    if (!asksForOffers(request)) return { text: flagsText(...flags.map((flag) => ({ ...own, ...flag }))), finishReason: "stop", ...flagsReply };
    const reply = offers[asked++] ?? flagsAskedAbout(request).map(({ flag }) => ({ flag, wording: plainWording(flag) }));
    return { text: offersText(...reply), finishReason: "stop", ...offersReply };
  };
}
