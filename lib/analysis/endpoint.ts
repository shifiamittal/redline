import { decideAccess } from "../access.ts";
import type { Environment } from "../account-mode.ts";
import { analyse } from "./analyse.ts";
import type { AnalysisFailure } from "./ask-model.ts";
import { connectModel } from "./model.ts";
import type { Model } from "./model.ts";
import { MAX_DOCUMENT_LENGTH } from "./types.ts";
import type { DocumentInput } from "./types.ts";

/** Room for the longest document with every character escaped or three bytes long. */
const MAX_BODY_BYTES = MAX_DOCUMENT_LENGTH * 6 + 1_000;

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
  { env = process.env, model = connectModel }: { env?: Environment; model?: () => Model | null } = {},
): Promise<Response> {
  try {
    const access = await decideAccess(request, { env });
    if (!access.allowed) return problem(access.status, access.code, access.message);

    const body = await readBody(request, MAX_BODY_BYTES);
    const input = body === "too-long" ? body : parseDocument(body);
    if (input === "too-long") {
      return problem(413, "too-long", "That document is too long for Redline to check in full, so it hasn't been checked.");
    }
    if (!input) return problem(400, "bad-request", "There was no contract text to check. Choose a file or paste the text, then try again.");

    const connected = model();
    if (!connected) {
      return problem(503, "not-connected", "Redline isn't connected to an AI provider yet, so it can't check contracts. Your contract wasn't sent to one.");
    }

    const outcome = await analyse(input, connected, { signal: request.signal });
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
  if (freelanceAgreement !== undefined && typeof freelanceAgreement !== "boolean") return null;
  return text.length > MAX_DOCUMENT_LENGTH ? "too-long" : { text, freelanceAgreement };
}

function problem(status: number, code: string, message: string): Response {
  return reply(status, { error: { code, message } });
}

function reply(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
