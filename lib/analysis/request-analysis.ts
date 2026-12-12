import { isAnalysisOf } from "./check-analysis.ts";
import { sendDocument } from "./send-document.ts";
import type { Failure, SendOptions } from "./send-document.ts";
import type { Analysis, DocumentInput } from "./types.ts";

export type AnalysisReply = { ok: true; analysis: Analysis } | Failure;

/** Sends a document's text from the browser to be analysed. Rejects only when `signal` was used to stop it. */
export async function requestAnalysis(document: DocumentInput, options: SendOptions): Promise<AnalysisReply> {
  const reply = await sendDocument("/api/analysis", document, (body) => isAnalysisOf(document.text, body), {
    offline: "Redline couldn't connect, so your contract hasn't been checked. Check your internet connection, then try again.",
    unexpected: "Something went wrong, so your contract hasn't been checked. Try again.",
  }, options);
  return reply.ok ? { ok: true, analysis: reply.value } : reply;
}
