import { decideAccess } from "../access.ts";
import type { Environment } from "../account-mode.ts";
import { analyse } from "./analyse.ts";
import type { AnalysisFailure } from "./ask-model.ts";
import { connectModel } from "./model.ts";
import type { Model } from "./model.ts";
import { STARTER_RED_LINES } from "./red-lines.ts";
import { FREELANCE_ANSWERS, MAX_DOCUMENT_LENGTH, TOO_LONG } from "./types.ts";
import type { DocumentInput, FreelanceAnswer } from "./types.ts";

/** Room for the longest document with every character escaped or three bytes long. */
const MAX_BODY_BYTES = MAX_DOCUMENT_LENGTH * 6 + 1_000;

/**
 * For the whole analysis, which asks the model several times, some after others.
 * Shorter than the route's `maxDuration`, and the waiting screen says 4 minutes.
 */
const ANALYSIS_TIMEOUT_MS = 240_000;

const FAILURES: Record<AnalysisFailure, string> = {
  failed: "The AI provider didn't answer, so your contract hasn't been checked. Wait a minute, then try again.",
  "cut-off": "The AI provider stopped partway through, so Redline threw the result away. Try again.",
  malformed: "The AI provider sent back something Redline couldn't use, so your contract hasn't been checked. Try again.",
};

/**
 * Answers a request to analyse a document. Nothing about the document is logged
 * or put in an error: no branch here reads a caught error, because a parser's
 * message can quote what it was given.
 */
export async function handleAnalysisRequest(
  request: Request,
  { env = process.env, model = connectModel, timeoutMs = ANALYSIS_TIMEOUT_MS }: { env?: Environment; model?: () => Model | null; timeoutMs?: number } = {},
): Promise<Response> {
  try {
    const access = await decideAccess(request, { env });
    if (!access.allowed) return problem(access.status, access.code, access.message);

    const body = await readBody(request, MAX_BODY_BYTES);
    const input = body === "too-long" ? body : parseDocument(body);
    if (input === "too-long") return problem(413, "too-long", TOO_LONG);
    if (!input) return problem(400, "bad-request", "Redline needs your contract's text, and an answer to whether it's a freelance agreement. Fill in both, then try again.");

    const connected = model();
    if (!connected) {
      return problem(503, "not-connected", "Redline isn't connected to an AI provider yet, so it can't check contracts. Your contract wasn't sent to one.");
    }

    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]);
    const outcome = await analyse({ ...input, redLines: STARTER_RED_LINES }, connected, { signal });
    return outcome.ok ? reply(200, outcome.analysis) : problem(502, outcome.reason, FAILURES[outcome.reason]);
  } catch {
    return problem(500, "unexpected", "Something went wrong, so your contract hasn't been checked. Try again.");
  }
}

/** Counts bytes as they arrive, because a request can lie about its length. */
async function readBody(request: Request, limit: number): Promise<string | "too-long"> {
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > limit) return "too-long";
    body += decoder.decode(chunk, { stream: true });
  }
  return body + decoder.decode();
}

function parseDocument(body: string): DocumentInput | "too-long" | null {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { text, freelanceAgreement } = value as Record<string, unknown>;
  if (typeof text !== "string" || !text.trim()) return null;
  if (!FREELANCE_ANSWERS.includes(freelanceAgreement as FreelanceAnswer)) return null;
  return text.length > MAX_DOCUMENT_LENGTH ? "too-long" : { text, freelanceAgreement: freelanceAgreement as FreelanceAnswer };
}

function problem(status: number, code: string, message: string): Response {
  return reply(status, { error: { code, message } });
}

function reply(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
