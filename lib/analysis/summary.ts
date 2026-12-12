import { askModel, DOCUMENT_IS_DATA, documentMessage, isListOfText, isObjectWith, isWords, objectSchema } from "./ask-model.ts";
import type { ModelAnswer } from "./ask-model.ts";
import { unsupportedFigures } from "./figure-check.ts";
import type { Model } from "./model.ts";
import { findEvery } from "./source-check.ts";
import type { SourceSentence } from "./source-check.ts";
import type { Summary, SummaryPoint } from "./types.ts";

/** What the model is asked for. A point's quotes are unproven until checked. */
type ModelPoint = {
  quotes: string[];
  /** Sentences that set a date or amount the quotes only name. Asked for apart, or the model gives the date without them. */
  definitions: string[];
  claim: string;
};

const INSTRUCTIONS = `You write a short summary of a contract for the person who has been asked to sign it. They are not a lawyer. Say what they would be agreeing to.

${DOCUMENT_IS_DATA}

In a contract for work, the person is the one who does the work. In any other contract, they are the one it was handed to, such as the tenant or the customer.

WHAT TO COVER

In this order, the ones the contract covers: the work, what it pays, when the pay arrives, who owns the work, how long the contract lasts, and how it can end. After those, up to four other promises that matter most to the person, such as keeping something private, limits on other work, or what they may have to pay if something goes wrong. Leave out headings, definitions, signatures and everyday arrangements. If the contract says nothing about a subject, leave the subject out and do not say it is missing.

Write 7 to 10 short points for an ordinary contract, and fewer for a short one. Cover one subject in each point, and never two that come from different clauses: how the contract renews and how the client can end it are two points, and so are keeping things private and limits on other work. Never gather what is left over into a last point: leave it out.

WHAT TO RETURN FOR EACH POINT, IN THIS ORDER

- "quotes": the sentences the point rests on, one sentence in each string. One is best and three is the most. Copy each sentence from its first word to its final punctuation, character for character. Keep the capitals, punctuation and quotation marks exactly as they are. Do not shorten, join, correct or paraphrase. Leave out the clause number: "7.2" is not part of the sentence after it. If a sentence introduces a list, copy from its introduction to the end of the list, in one string.
- "definitions": contracts often set a date or an amount in one place and use a name for it everywhere else, such as "the Opening Date" or "the rate in Schedule 2". If your quotes use such a name, and the claim will give the date or the amount itself, copy the sentence that sets it here, in the same exact way. Otherwise an empty list, which is usual. Never put a sentence here only to explain a word, such as what "Working Day", "Fees" or "Deliverables" means.
- "claim": one sentence in everyday words, or two short ones, spoken to the person as "you", and under 40 words in all. Call the other side what it is, in small letters, such as "the client". Say only what the quoted sentences say, then stop.

The person sees only the sentences in "quotes" and "definitions" under the claim, and checks one against the other. Every fact, amount, date, name and condition in "claim" must be written in those sentences. Each point is read on its own, so never carry a date or an amount over from another point: if the quote says "the total Fees in Schedule 2" and you have not copied the sentence that sets them, write "the total fees" and no figure. Give amounts and lengths of time as the quotes do, such as "12 months" and not "a year", and never add them up. Keep every condition that changes the meaning, such as "only after", "unless", "up to" or "in addition to", and if there is no room for it, leave out the whole statement it belongs to. Do not turn "may" into "will". Keep straight who must do what, and for whom. When both sides make a promise, say that both do.

Do not give advice, warnings or opinions. Do not say what could happen as a result, or whether a term is usual, good, bad, strict or fair. Do not call anything safe.

Use no legal words where everyday ones exist. Write "end the contract", not "terminate"; "what you may have to pay", not "liability"; "private information", not "confidential information"; "sales tax (VAT)", not "value added tax"; "changes", not "revisions"; "you work for yourself", not "independent contractor". If a legal word can't be avoided, explain it in the same sentence: write "a private judge (an arbitrator)", never "an arbitrator" alone. Do not use the contract's own defined words, such as "Deliverables" or "Services": say in plain words what they are.

A quote that does not match the contract exactly is thrown away along with its point. So is a point with a date or a number in its claim that is not in its own "quotes" or "definitions".

For example, if a contract said "1.4 "Opening Date" means 3 May 2027. 3.1 The Baker will supply forty loaves each weekday from the Opening Date. 3.2 The Cafe will pay each invoice within 21 days of receiving it. 3.3 Each party will keep the other's recipes private.", three points would be:
{"quotes": ["The Baker will supply forty loaves each weekday from the Opening Date."], "definitions": ["\\"Opening Date\\" means 3 May 2027."], "claim": "You supply forty loaves every weekday from 3 May 2027."}
{"quotes": ["The Cafe will pay each invoice within 21 days of receiving it."], "definitions": [], "claim": "The cafe pays each of your invoices within 21 days of getting it."}
{"quotes": ["Each party will keep the other's recipes private."], "definitions": [], "claim": "You and the cafe both keep each other's recipes private."}

Use only what the contract says. If it says nothing that can be summarised, return an empty list.

Reply with one JSON object and nothing else, in this form: {"points": [...]}`;

const LIST_OF_TEXT = { type: "array", items: { type: "string" } };
const REPLY_SCHEMA = objectSchema({
  points: {
    type: "array",
    items: objectSchema({
      quotes: LIST_OF_TEXT,
      definitions: LIST_OF_TEXT,
      claim: { type: "string" },
    } satisfies Record<keyof ModelPoint, unknown>),
  },
});

/** The model's own summary, not yet checked against the document. */
export function askForSummary(text: string, model: Model, signal: AbortSignal): Promise<ModelAnswer<ModelPoint[]>> {
  return askModel(
    model,
    {
      messages: [
        { role: "system", content: INSTRUCTIONS },
        documentMessage(text, "Summarise the contract above."),
      ],
      schema: { name: "contract_summary", schema: REPLY_SCHEMA },
      signal,
    },
    parseReply,
  );
}

/** Keeps only the points whose every sentence is in the document, and whose every figure is in those sentences. */
export function checkSummary(asked: ModelPoint[], findSentence: (quote: string) => SourceSentence | null): Summary {
  const points: SummaryPoint[] = [];
  for (const { quotes, definitions, claim } of asked) {
    const sources = quotes.length > 0 ? findEvery(findSentence, [...quotes, ...definitions]) : null;
    if (!sources || unsupportedFigures(claim, sources.map(({ text }) => text)).length > 0) continue;
    points.push({ claim: claim.trim(), sources });
  }
  return { points, someDropped: points.length < asked.length };
}

function parseReply(reply: unknown): ModelPoint[] | null {
  if (!isObjectWith(reply, "points") || !Array.isArray(reply.points)) return null;
  return reply.points.every(isModelPoint) ? reply.points : null;
}

function isModelPoint(value: unknown): value is ModelPoint {
  return isObjectWith(value, "quotes", "definitions", "claim") && isListOfText(value.quotes) && isListOfText(value.definitions) && isWords(value.claim);
}
