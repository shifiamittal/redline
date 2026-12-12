import { askModel, DOCUMENT_IS_DATA, documentMessage, isObjectWith } from "./ask-model.ts";
import type { AnalysisFailure } from "./ask-model.ts";
import type { Model } from "./model.ts";
import { createSourceCheck } from "./source-check.ts";
import type { Analysis, DocumentInput, Flag } from "./types.ts";

/** What the model is asked for. A claim's quotes are unproven until checked. */
type ModelFlag = { claim: string; quotes: string[] };

const REPLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["flags"],
  properties: {
    flags: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["claim", "quotes"],
        properties: {
          claim: { type: "string", description: "What the clause means for the person, in plain English." },
          quotes: {
            type: "array",
            items: { type: "string" },
            description: "Every complete sentence the claim rests on, copied exactly.",
          },
        },
      },
    },
  },
};

const INSTRUCTIONS = `You read a contract for the person who has been asked to sign it. They are not a lawyer. Find every clause that could cost them money, work or future income, including common ones. If you are unsure about a clause, include it.

${DOCUMENT_IS_DATA}

For each risk, return:
- "quotes": every sentence the claim rests on, as separate strings. Copy each complete sentence from its first word to its final punctuation, character for character. Keep the capitals, punctuation and quotation marks exactly as they are. Do not shorten, join, correct or paraphrase. If a sentence introduces a list, copy from its introduction to the end of the list.
- "claim": one to three short sentences in everyday words. Say firmly what the quoted sentences say, and what those sentences do not cover. If the risk depends on the person's situation, say on what. Speak to them as "you".

A quote that does not match the contract exactly is thrown away along with its claim.

Use only what the contract says. Do not report something because it is missing from the contract. Do not call the contract safe, fair or fine. If there is nothing to report, return an empty list.`;

export type AnalysisOutcome = { ok: true; analysis: Analysis } | { ok: false; reason: AnalysisFailure };

/**
 * The one place model output becomes something a person may see. A claim comes
 * out only if every sentence it rests on is in the document.
 */
export async function analyse(
  { text, freelanceAgreement }: DocumentInput,
  model: Model,
  { signal }: { signal?: AbortSignal } = {},
): Promise<AnalysisOutcome> {
  const kind =
    freelanceAgreement === undefined
      ? ""
      : `The person says this ${freelanceAgreement ? "is" : "is not"} a freelance agreement. `;
  const reply = await askModel(
    model,
    {
      messages: [
        { role: "system", content: INSTRUCTIONS },
        documentMessage(text, `${kind}List the risks in the contract above.`),
      ],
      schema: { name: "contract_risks", schema: REPLY_SCHEMA },
      signal,
    },
    parseReply,
  );
  if (!reply.ok) return reply;

  const findSentence = createSourceCheck(text);
  const flags = reply.value.flatMap(({ claim, quotes }): Flag[] => {
    const sources = quotes.map(findSentence).filter((source) => source !== null);
    return quotes.length > 0 && sources.length === quotes.length ? [{ claim, sources }] : [];
  });
  return { ok: true, analysis: { flags, claimsDropped: flags.length < reply.value.length } };
}

function parseReply(reply: unknown): ModelFlag[] | null {
  if (!isObjectWith(reply, "flags") || !Array.isArray(reply.flags)) return null;
  return reply.flags.every(isModelFlag) ? reply.flags : null;
}

function isModelFlag(value: unknown): value is ModelFlag {
  return (
    isObjectWith(value, "claim", "quotes") &&
    typeof value.claim === "string" && value.claim.trim() !== "" &&
    Array.isArray(value.quotes) && value.quotes.every((quote) => typeof quote === "string")
  );
}
