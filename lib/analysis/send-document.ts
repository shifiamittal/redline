import type { SourceSentence, SummaryPoint } from "./types.ts";

/** `message` is written for the person and can be shown as it is. */
export type Failure = { ok: false; signedOut: boolean; message: string };
/** `token` is the signed-in person's, or null on a local copy with no accounts. */
export type SendOptions = { token: string | null; signal: AbortSignal };

/**
 * Posts a document's text from the browser and takes the reply only if
 * `isExpected` accepts it. Rejects only when `signal` was used to stop it.
 */
export async function sendDocument<T>(
  path: string,
  body: object,
  isExpected: (reply: unknown) => reply is T,
  messages: { offline: string; unexpected: string },
  { token, signal }: SendOptions,
): Promise<{ ok: true; value: T } | Failure> {
  let response: Response;
  let reply: unknown;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
      signal,
    });
    reply = await response.json().catch(() => null);
  } catch {
    signal.throwIfAborted();
    return { ok: false, signedOut: false, message: messages.offline };
  }
  signal.throwIfAborted();

  if (response.ok && isExpected(reply)) return { ok: true, value: reply };
  const message = (reply as { error?: { message?: unknown } } | null)?.error?.message;
  return { ok: false, signedOut: response.status === 401, message: typeof message === "string" ? message : messages.unexpected };
}

/** A last look: every sentence about to be shown is the one at that place in this document. */
export function areSentencesOf(text: string, sources: SourceSentence[] | undefined): boolean {
  return Array.isArray(sources) && sources.length > 0 &&
    sources.every((source) => source?.text && source.text === text.slice(source.start, source.end));
}

export function isPointOf(text: string, point: SummaryPoint | null): boolean {
  return typeof point?.claim === "string" && areSentencesOf(text, point.sources);
}
