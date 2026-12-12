import { isPointOf, sendDocument } from "./send-document.ts";
import type { Failure, SendOptions } from "./send-document.ts";
import type { Answer, QuestionInput } from "./types.ts";

export type AnswerReply = { ok: true; answer: Answer } | Failure;

/** Sends a question and the document's text from the browser. Rejects only when `signal` was used to stop it. */
export async function requestAnswer({ text, question }: QuestionInput, options: SendOptions): Promise<AnswerReply> {
  const reply = await sendDocument("/api/question", { text, question }, (body) => isAnswerOf(text, body), {
    offline: "Redline couldn't connect, so your question hasn't been answered. Check your internet connection, then ask again.",
    unexpected: "Something went wrong, so your question hasn't been answered. Ask again.",
  }, options);
  return reply.ok ? { ok: true, answer: reply.value } : reply;
}

function isAnswerOf(text: string, body: unknown): body is Answer {
  const answer = body as Answer | null;
  if (answer?.outcome !== "answered") return answer?.outcome === "not-answered" || answer?.outcome === "unbacked";
  return typeof answer.partial === "boolean" && Array.isArray(answer.claims) && answer.claims.length > 0 &&
    answer.claims.every((claim) => isPointOf(text, claim));
}
