import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { SEVERITIES, STARTER_RED_LINES } from "./analysis/red-lines.ts";
import type { RedLine, Severity } from "./analysis/red-lines.ts";

/** One row of a person's list. */
export type SavedRedLine = {
  id: string;
  /** Which starter red line it is, or null when it is in the person's own words. */
  starterKey: string | null;
  text: string;
  severity: Severity;
};

/** The database enforces both of these. Change them there too. */
export const MAX_RED_LINES = 30;
export const MAX_RED_LINE_LENGTH = 200;

export type RedLineFailure = "full" | "duplicate" | "gone" | "signed-out" | "offline" | "unexpected";

/** Thrown by everything here that talks to the database. */
export class RedLineError extends Error {
  readonly reason: RedLineFailure;
  constructor(reason: RedLineFailure) {
    super(reason);
    this.reason = reason;
  }
}

const COLUMNS = "id, starter_key, text, severity";

/**
 * A person's list in the order it is stored, after giving them the starter red
 * lines if they have never had them. Row-level security decides whose rows come
 * back, and naming the person means a mistake there still can't mix two lists.
 */
export async function loadRedLines(supabase: SupabaseClient, userId: string): Promise<SavedRedLine[]> {
  await settle(supabase.rpc("start_red_lines"));
  const rows = await settle(
    supabase.from("red_lines").select(COLUMNS).eq("user_id", userId).order("created_at").order("id"),
  );
  if (!Array.isArray(rows)) throw new RedLineError("unexpected");
  return rows.map(readRow);
}

/** `text` has been through `tidyRedLine`. The database makes it Medium. */
export async function addRedLine(supabase: SupabaseClient, text: string): Promise<SavedRedLine> {
  return onlyRow(await settle(supabase.from("red_lines").insert({ text }).select(COLUMNS)));
}

/** New words make a starter red line the person's own, so the row that comes back may have a new severity. */
export async function editRedLine(supabase: SupabaseClient, id: string, text: string): Promise<SavedRedLine> {
  return onlyRow(await settle(supabase.from("red_lines").update({ text }).eq("id", id).select(COLUMNS)));
}

/** One that has already gone, perhaps in another tab, counts as removed. */
export async function removeRedLine(supabase: SupabaseClient, id: string): Promise<void> {
  await settle(supabase.from("red_lines").delete().eq("id", id));
}

/** Puts a removed red line back, a starter one at the severity it had. */
export async function putBackRedLine(supabase: SupabaseClient, { starterKey, text }: SavedRedLine): Promise<void> {
  if (starterKey) await settle(supabase.rpc("restore_starter_red_line", { starter: starterKey }));
  else await addRedLine(supabase, text);
}

/**
 * The list as the analysis takes it. A starter red line keeps its own key, which
 * is how the server knows the one whose severity depends on the clause. Others
 * are numbered, because the model copies a short id more reliably than a long one.
 */
export function asChecks(list: readonly SavedRedLine[]): RedLine[] {
  let own = 0;
  return list.map(({ starterKey, text, severity }) => ({ id: starterKey ?? `mine-${++own}`, text, severity }));
}

/** Worst first. Within a severity, the order they were added. */
export function worstFirst(list: readonly SavedRedLine[]): SavedRedLine[] {
  return list.toSorted((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
}

/** The starter list as it looks to someone with no account to save it in. */
export const STARTER_LIST: readonly SavedRedLine[] = STARTER_RED_LINES.map(({ id, ...rest }) => ({ id, starterKey: id, ...rest }));

/** A red line is one line, whatever was pasted. */
export function tidyRedLine(text: string): string {
  return text.replace(/[\s\p{Cc}]+/gu, " ").trim();
}

/** What is wrong with a red line before it is sent, or null. */
export function problemWith(text: string): string | null {
  const { length } = tidyRedLine(text);
  if (length === 0) return "Write your red line first.";
  if (length > MAX_RED_LINE_LENGTH) return `That red line is ${length} characters long, and the limit is ${MAX_RED_LINE_LENGTH}. Shorten it, or split it into two.`;
  return null;
}

const EXPLANATIONS: Record<RedLineFailure, string> = {
  full: `You already have ${MAX_RED_LINES} red lines, which is the most Redline allows. Remove one first.`,
  duplicate: "That red line is already on your list.",
  gone: "That red line isn't on your list any more. You may have removed it in another tab.",
  "signed-out": "You've been signed out, so that wasn't saved. Sign in again to carry on.",
  offline: "Redline couldn't connect, so that wasn't saved. Check your internet connection, then try again.",
  unexpected: "Something went wrong, so that wasn't saved. Try again.",
};

/** Why a change wasn't saved, for the person who made it. */
export function explainRedLineError(error: unknown): string {
  return EXPLANATIONS[reasonOf(error)];
}

export function reasonOf(error: unknown): RedLineFailure {
  return error instanceof RedLineError ? error.reason : "unexpected";
}

type Reply = { data: unknown; error: PostgrestError | null; status: number };

async function settle(request: PromiseLike<Reply>): Promise<unknown> {
  const { data, error, status } = await request;
  if (!error) return data;
  if (error.code === "RL030") throw new RedLineError("full");
  if (error.code === "23505") throw new RedLineError("duplicate");
  if (status === 401) throw new RedLineError("signed-out");
  // The client reports a request that got no answer as status 0.
  throw new RedLineError(status === 0 ? "offline" : "unexpected");
}

function onlyRow(rows: unknown): SavedRedLine {
  if (!Array.isArray(rows)) throw new RedLineError("unexpected");
  // Row-level security hides a row rather than refusing it, so nothing changed means there was nothing to change.
  if (rows.length === 0) throw new RedLineError("gone");
  return readRow(rows[0]);
}

/** A row that isn't what was expected is an error, so no red line is ever skipped without a word. */
function readRow(row: unknown): SavedRedLine {
  const { id, starter_key: starterKey, text, severity } = (row ?? {}) as Record<string, unknown>;
  if (
    typeof id !== "string" || !(starterKey === null || typeof starterKey === "string") ||
    typeof text !== "string" || !text.trim() || !SEVERITIES.includes(severity as Severity)
  ) throw new RedLineError("unexpected");
  return { id, starterKey, text, severity: severity as Severity };
}
