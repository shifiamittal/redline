import { connectAs, decideAccess } from "../access.ts";
import type { Person } from "../access.ts";
import type { Environment } from "../account-mode.ts";
import type { AnalysisFailure, ModelAnswer } from "./ask-model.ts";
import { connectModel } from "./model.ts";
import type { Model } from "./model.ts";
import { MAX_DOCUMENT_LENGTH, MAX_QUESTION_LENGTH, TOO_LONG } from "./types.ts";

/** Room for the longest document with every character escaped or three bytes long, and a question beside it. */
const MAX_BODY_BYTES = (MAX_DOCUMENT_LENGTH + MAX_QUESTION_LENGTH) * 6 + 1_000;

/**
 * For everything one request asks the model, some of it after the rest. Shorter
 * than each route's `maxDuration`, and the waiting screens say 4 minutes.
 */
const TIMEOUT_MS = 240_000;

/** `model` and `timeoutMs` are for tests. */
export type EndpointOptions = { env?: Environment; model?: () => Model | null; timeoutMs?: number };

/** What is different about each route that sends a document to the model. */
type Job<Input> = {
  /**
   * The input, or the refusal to send when there can't be one. `text` is a
   * document of an accepted length. `person` is null on a local copy with no accounts.
   */
  prepare: (text: string, body: Record<string, unknown>, person: Person | null) => Input | Response | Promise<Input | Response>;
  run: (input: Input, model: Model, signal: AbortSignal) => Promise<ModelAnswer<unknown>>;
  /** For a person, as they are. */
  messages: Record<AnalysisFailure | "bad-request" | "not-connected" | "unexpected", string>;
};

/**
 * Answers a request that sends a document to the model. Nothing in the request
 * is logged or put in an error: no branch here reads a caught error, because a
 * parser's message can quote what it was given.
 */
export async function handleModelRequest<Input>(
  request: Request,
  { prepare, run, messages }: Job<Input>,
  { env = process.env, model = connectModel, timeoutMs = TIMEOUT_MS }: EndpointOptions = {},
): Promise<Response> {
  try {
    const access = await decideAccess(request, { env });
    if (!access.allowed) return problem(access.status, access.code, access.message);

    const body = await readBody(request, MAX_BODY_BYTES);
    if (body === "too-long") return problem(413, "too-long", TOO_LONG);
    const fields = parseObject(body);
    if (!fields || typeof fields.text !== "string" || !fields.text.trim()) return problem(400, "bad-request", messages["bad-request"]);
    if (fields.text.length > MAX_DOCUMENT_LENGTH) return problem(413, "too-long", TOO_LONG);

    const connected = model();
    if (!connected) return problem(503, "not-connected", messages["not-connected"]);

    const supabase = access.user && connectAs(request, env);
    const input = await prepare(fields.text, fields, access.user && supabase && { id: access.user.id, supabase });
    if (input instanceof Response) return input;

    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]);
    const outcome = await run(input, connected, signal);
    return outcome.ok ? reply(200, outcome.value) : problem(502, outcome.reason, messages[outcome.reason]);
  } catch {
    return problem(500, "unexpected", messages.unexpected);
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

function parseObject(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body);
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function problem(status: number, code: string, message: string): Response {
  return reply(status, { error: { code, message } });
}

function reply(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
