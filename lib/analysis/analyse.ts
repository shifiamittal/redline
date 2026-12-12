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
        required: ["quotes", "claim"],
        properties: {
          quotes: {
            type: "array",
            items: { type: "string" },
            description: "Each sentence the claim rests on, copied exactly, one sentence in each string.",
          },
          claim: { type: "string", description: "What the clause means for the person, in plain English." },
        },
      },
    },
  },
};

const INSTRUCTIONS = `You read a contract for the person who has been asked to sign it. They are not a lawyer. Find every clause that could cost them money, work or future income, including common ones. If you are unsure about a clause, include it.

${DOCUMENT_IS_DATA}

For each risk, return:
- "quotes": the sentences the claim rests on, one sentence in each string. Copy each sentence from its first word to its final punctuation, character for character. Keep the capitals, punctuation and quotation marks exactly as they are. Do not shorten, join, correct or paraphrase.
  - A clause often holds several sentences. Quote only the ones that carry the risk, each in its own string, and never a whole clause in one string.
  - Leave out the clause number. "7.2" is not part of the sentence after it.
  - If a sentence introduces a list, copy from its introduction to the end of the list, in one string.
- "claim": one to three short sentences in everyday words, spoken to the person as "you". Say firmly what the quoted sentences say, and what those sentences do not cover. If the risk depends on the person's situation, say on what. The person sees only the sentences you quoted under the claim, so every fact, amount and date in the claim must be in one of them. Do not bring in anything from another clause unless you quote its sentence too. Do not guess at what a sentence might be read to mean.

For example, if a contract said "7.2 The Baker will supply bread daily. The Cafe may return any loaf without paying for it. The Baker must collect returned loaves.", the risk would be:
{"quotes": ["The Cafe may return any loaf without paying for it.", "The Baker must collect returned loaves."], "claim": "The cafe can send back any loaf and not pay for it, and you have to collect it. The sentences give no limit on how many loaves or how late."}

A quote that does not match the contract exactly is thrown away along with its claim.

Go through the contract in order, from its first line to its last, and do not stop early. Put different risks in separate entries, even when they are in the same clause. If a later part of the contract repeats a risk in its own words, report it again.

Before writing a claim, work out who each sentence puts the duty or the cost on, and who it helps. A sentence that only helps the person, or only asks them to do the job they are paid for, is not a risk.

Use only what the contract says. Do not report something because it is missing from the contract. Do not call the contract safe, fair or fine. If there is nothing to report, return an empty list.

Reply with one JSON object and nothing else, in this form: {"flags": [{"quotes": ["..."], "claim": "..."}]}`;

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
