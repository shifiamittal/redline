export type ModelMessage = { role: "system" | "user"; content: string };

export type ModelRequest = {
  messages: ModelMessage[];
  /** The JSON Schema the reply must follow. The reply is checked again here, never trusted. */
  schema: { name: string; schema: Record<string, unknown> };
  signal?: AbortSignal | undefined;
};

/** `finishReason` is "stop" only when the model finished by itself. */
export type ModelReply = { text: string; finishReason: string };

/** Sends one request to a language model. Throws if no reply came back. */
export type Model = (request: ModelRequest) => Promise<ModelReply>;

/**
 * The model this server uses, or null when none is connected. The one place a
 * model is made. No provider is connected yet, so the route says so.
 */
export function connectModel(): Model | null {
  return null;
}
