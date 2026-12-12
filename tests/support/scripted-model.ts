import type { Model, ModelReply, ModelRequest } from "../../lib/analysis/model.ts";
import { modelFlag } from "./model-flag.ts";
import type { ModelFlag } from "./model-flag.ts";

/** One summary point as the model sends it. */
export type ModelPoint = { quotes: string[]; definitions: string[]; claim: string };

type Script = {
  flags?: Partial<ModelFlag>[];
  points?: Partial<ModelPoint>[];
  /** Replaces parts of one whole reply, for a test about a reply that went wrong. */
  flagsReply?: Partial<ModelReply>;
  summaryReply?: Partial<ModelReply>;
};

export const flagsText = (...flags: Partial<ModelFlag>[]) => JSON.stringify({ flags: flags.map(modelFlag) });
export const pointsText = (...points: Partial<ModelPoint>[]) =>
  JSON.stringify({ points: points.map((point) => ({ quotes: [], definitions: [], claim: "A point.", ...point })) });

export const asksForSummary = (request: ModelRequest) => request.schema.name === "contract_summary";

/** A model that gives these replies, whatever the document says. An analysis asks it for the flags and for the summary. */
export function scriptedModel({ flags = [], points = [], flagsReply, summaryReply }: Script = {}): Model {
  return async (request) => asksForSummary(request)
    ? { text: pointsText(...points), finishReason: "stop", ...summaryReply }
    : { text: flagsText(...flags), finishReason: "stop", ...flagsReply };
}
