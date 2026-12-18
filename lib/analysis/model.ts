import type { Environment } from "../account-mode.ts";
import { openRouter } from "./open-router.ts";

export type ModelMessage = { role: "system" | "user"; content: string };

export type ModelRequest = {
  messages: ModelMessage[];
  /** The JSON Schema the reply must follow. The reply is checked again here, never trusted. */
  schema: { name: string; schema: Record<string, unknown> };
  signal?: AbortSignal | undefined;
};

/** `finishReason` is "stop" only when the model finished by itself. */
export type ModelReply = { text: string; finishReason: string; usage?: ModelUsage };

/** What a reply took. A number the provider left out is undefined, never a guess. */
export type ModelUsage = {
  provider: string | undefined;
  inputTokens: number | undefined;
  /** Includes the reasoning tokens. */
  outputTokens: number | undefined;
  reasoningTokens: number | undefined;
  /** In US dollars. */
  cost: number | undefined;
};

/** Sends one request to a language model. Throws if no reply came back. */
export type Model = (request: ModelRequest) => Promise<ModelReply>;

/**
 * The model this server uses, or null when none is connected. The one place a
 * model is made. `url` and `timeoutMs` are for tests.
 */
export function connectModel(
  env: Environment = process.env,
  options: { url?: string; timeoutMs?: number } = {},
): Model | null {
  const key = env.OPENROUTER_API_KEY?.trim();
  const model = env.OPENROUTER_MODEL?.trim();
  return key && model ? openRouter({ key, model, ...options }) : null;
}
