import { SEVERITIES } from "./red-lines.ts";
import type { Analysis, DocumentInput, Flag, SourceSentence, SummaryPoint } from "./types.ts";

export type AnalysisReply =
  | { ok: true; analysis: Analysis }
  /** `message` is written for the person and can be shown as it is. */
  | { ok: false; signedOut: boolean; message: string };

/**
 * Sends a document's text from the browser to be analysed. `token` is the
 * signed-in person's, or null on a local copy with no accounts. Rejects only
 * when `signal` was used to stop it.
 */
export async function requestAnalysis(
  document: DocumentInput,
  { token, signal }: { token: string | null; signal: AbortSignal },
): Promise<AnalysisReply> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch("/api/analysis", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify(document),
      signal,
    });
    body = await response.json().catch(() => null);
  } catch {
    signal.throwIfAborted();
    return failure("Redline couldn't connect, so your contract hasn't been checked. Check your internet connection, then try again.");
  }
  signal.throwIfAborted();

  if (response.ok && isAnalysisOf(document.text, body)) return { ok: true, analysis: body };
  return { ...failure(messageIn(body)), signedOut: response.status === 401 };
}

function failure(message: string): Extract<AnalysisReply, { ok: false }> {
  return { ok: false, signedOut: false, message };
}

/** A last look: every sentence about to be shown is the one at that place in this document. */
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
    analysis.summary.points.every((point: SummaryPoint | null) => typeof point?.claim === "string" && areSentencesOf(text, point.sources))
  );
}

function isFlagOf(text: string, flag: Flag | null): boolean {
  return (
    typeof flag?.claim === "string" &&
    typeof flag.gist === "string" &&
    typeof flag.counterOffer === "string" && flag.counterOffer.trim() !== "" &&
    SEVERITIES.includes(flag.severity) &&
    areSentencesOf(text, flag.sources)
  );
}

function areSentencesOf(text: string, sources: SourceSentence[] | undefined): boolean {
  return Array.isArray(sources) && sources.length > 0 &&
    sources.every((source) => source?.text && source.text === text.slice(source.start, source.end));
}

function messageIn(body: unknown): string {
  const message = (body as { error?: { message?: unknown } } | null)?.error?.message;
  return typeof message === "string" ? message : "Something went wrong, so your contract hasn't been checked. Try again.";
}
