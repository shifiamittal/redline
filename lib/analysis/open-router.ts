import type { Model, ModelReply } from "./model.ts";

const CHAT_COMPLETIONS = "https://openrouter.ai/api/v1/chat/completions";

/**
 * The most a reply may use, the model's reasoning included. The longest document
 * accepted, full of risky clauses, has needed about 12,000 for its flags, which
 * is why counter-offers are asked for separately. A reply that needs more is cut
 * off, which is an error and never half a result.
 */
export const MAX_REPLY_TOKENS = 16_000;

/**
 * Shorter than the route's `maxDuration`, so a slow reply ends in a message
 * instead of a dead request. The waiting screen tells people it is 4 minutes.
 */
export const MODEL_TIMEOUT_MS = 240_000;

/**
 * Who may serve a request. `data_collection` and `zdr` keep the text away from
 * services that OpenRouter lists as storing it or training on it. With no
 * fallback allowed, a request no such service can take fails instead of going
 * somewhere else. The privacy policy (app/(legal)/privacy) names Fireworks, so
 * change them together.
 */
const PROVIDER = {
  order: ["fireworks"],
  allow_fallbacks: false,
  require_parameters: true,
  data_collection: "deny",
  zdr: true,
};

export type OpenRouterSettings = { key: string; model: string; url?: string; timeoutMs?: number };

/**
 * A model reached through OpenRouter. Server only. Every error thrown here is
 * worded here: OpenRouter's own can repeat the document, and `fetch` can repeat
 * the key.
 */
export function openRouter(
  { key, model, url = CHAT_COMPLETIONS, timeoutMs = MODEL_TIMEOUT_MS }: OpenRouterSettings,
): Model {
  return async ({ messages, schema, signal }) => {
    const timeout = AbortSignal.timeout(timeoutMs);
    let status: number;
    let body: unknown;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          messages,
          provider: PROVIDER,
          reasoning: { effort: "low", exclude: true },
          response_format: { type: "json_schema", json_schema: { ...schema, strict: true } },
          max_tokens: MAX_REPLY_TOKENS,
          // Copying sentences exactly leaves nothing to vary.
          temperature: 0,
        }),
        // A redirect would carry the document to an address nobody chose.
        redirect: "error",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      status = response.status;
      if (response.ok) body = await response.json();
      else await response.body?.cancel();
    } catch {
      if (signal?.aborted) throw new Error("The request to OpenRouter was stopped.");
      if (timeout.aborted) throw new Error(`OpenRouter took longer than ${timeoutMs / 1000} seconds.`);
      throw new Error("OpenRouter couldn't be reached, or its reply couldn't be read.");
    }
    if (status !== 200) throw new Error(`OpenRouter refused the request with status ${status}.`);
    return readReply(body as Completion | null);
  };
}

/** What is used of OpenRouter's reply. Any of it may be missing. */
type Completion = {
  error?: unknown;
  provider?: string;
  choices?: { error?: unknown; finish_reason?: string | null; message?: { content?: unknown } }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    completion_tokens_details?: { reasoning_tokens?: number } | null;
    cost?: number;
  };
};

/** OpenRouter reports an error met partway through inside a reply with status 200. */
function readReply(body: Completion | null): ModelReply {
  const choice = body?.choices?.[0];
  if (body?.error || choice?.error) throw new Error("OpenRouter reported an error in its reply.");
  if (!choice) throw new Error("OpenRouter's reply had no answer in it.");
  const content = choice.message?.content;
  const { usage } = body!;
  return {
    text: typeof content === "string" ? content : "",
    finishReason: choice.finish_reason ?? "",
    usage: {
      provider: body!.provider,
      inputTokens: usage?.prompt_tokens,
      outputTokens: usage?.completion_tokens,
      reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens,
      cost: usage?.cost,
    },
  };
}
