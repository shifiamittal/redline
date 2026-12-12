import { SEVERITIES } from "./red-lines.ts";
import { areSentencesOf, isPointOf, sendDocument } from "./send-document.ts";
import type { Failure, SendOptions } from "./send-document.ts";
import type { Analysis, DocumentInput, Flag } from "./types.ts";

export type AnalysisReply = { ok: true; analysis: Analysis } | Failure;

/** Sends a document's text from the browser to be analysed. Rejects only when `signal` was used to stop it. */
export async function requestAnalysis(document: DocumentInput, options: SendOptions): Promise<AnalysisReply> {
  const reply = await sendDocument("/api/analysis", document, (body) => isAnalysisOf(document.text, body), {
    offline: "Redline couldn't connect, so your contract hasn't been checked. Check your internet connection, then try again.",
    unexpected: "Something went wrong, so your contract hasn't been checked. Try again.",
  }, options);
  return reply.ok ? { ok: true, analysis: reply.value } : reply;
}

function isAnalysisOf(text: string, body: unknown): body is Analysis {
  const analysis = body as Analysis | null;
  if (!Array.isArray(analysis?.flags) || !Array.isArray(analysis.checks) || !Array.isArray(analysis.summary?.points)) return false;
  return (
    ["none", "minor", "serious"].includes(analysis.droppedClaims) &&
    typeof analysis.untuned === "boolean" &&
    typeof analysis.noSeriousRisks === "boolean" &&
    !(analysis.noSeriousRisks && analysis.flags.some((flag) => flag?.severity !== "Low")) &&
    analysis.flags.every((flag) => isFlagOf(text, flag)) &&
    typeof analysis.summary.someDropped === "boolean" &&
    analysis.summary.points.every((point) => isPointOf(text, point))
  );
}

function isFlagOf(text: string, flag: Flag | null): boolean {
  return (
    typeof flag?.claim === "string" &&
    typeof flag.gist === "string" &&
    typeof flag.counterOffer === "string" && flag.counterOffer.trim() !== "" &&
    SEVERITIES.includes(flag.severity) &&
    (flag.alsoUnder === undefined || Array.isArray(flag.alsoUnder)) &&
    areSentencesOf(text, flag.sources)
  );
}
