import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { isAnalysisOf } from "./analysis/check-analysis.ts";
import { FREELANCE_ANSWERS } from "./analysis/types.ts";
import type { Analysis, FreelanceAnswer } from "./analysis/types.ts";
import { isReadNote } from "./document-messages.ts";
import type { ReadNote } from "./document-reader.ts";

/** A result as it is sent to the library, with everything needed to show it again. */
export type DocumentToSave = {
  /** Made once for each result, so that saving it again can't make a second copy. */
  id: string;
  name: string;
  /** Exactly what was read from the file or pasted. */
  text: string;
  freelanceAgreement: FreelanceAnswer;
  notes: ReadNote[];
  analysis: Analysis;
};
export type SavedDocument = DocumentToSave & { savedAt: string };
/** A row of the list, without the text or what was found in it. */
export type ListedDocument = Pick<SavedDocument, "id" | "name" | "savedAt">;

/** The database enforces both of these. Change them there too. */
export const MAX_SAVED_DOCUMENTS = 200;
export const MAX_NAME_LENGTH = 200;
const SUGGESTED_NAME_LENGTH = 80;
const LONGEST_WAIT_MS = 30_000;

export type LibraryFailure =
  | "full"
  /** Over the database's size limit. */
  | "too-big"
  /** The text has a character that Postgres can't hold. */
  | "unstorable"
  /** Deleted, never there, or someone else's. Which one is never told. */
  | "gone"
  /** The row isn't a whole analysis of its own text, so none of it can be shown. */
  | "damaged"
  | "signed-out" | "offline" | "unexpected";

/** Thrown by everything here that talks to the database. */
export class LibraryError extends Error {
  readonly reason: LibraryFailure;
  constructor(reason: LibraryFailure) {
    super(reason);
    this.reason = reason;
  }
}

export function reasonOf(error: unknown): LibraryFailure {
  return error instanceof LibraryError ? error.reason : "unexpected";
}

/**
 * Everything here names the person as well as relying on row-level security. For
 * a save, that also stops a result landing in the library of another account that
 * has signed in on the same browser since.
 */
export async function saveDocument(supabase: SupabaseClient, userId: string, document: DocumentToSave): Promise<void> {
  const { id, name, text, freelanceAgreement, notes, analysis } = document;
  // Postgres can't hold these, and changing the text could break a quote.
  if (/[\0\p{Cs}]/u.test(text)) throw new LibraryError("unstorable");
  try {
    await settle(supabase.from("saved_documents").insert({
      id, user_id: userId, name, text, freelance_agreement: freelanceAgreement, reading_notes: notes, analysis,
    }).abortSignal(AbortSignal.timeout(LONGEST_WAIT_MS)));
  } catch (error) {
    const maybeThere = error instanceof LibraryError && (error.reason === "full" || error.reason === "unexpected");
    // An earlier try can have arrived with only its answer lost.
    if (!maybeThere || !(await isThere(supabase, userId, id).catch(() => false))) throw error;
  }
}

/** Newest first. The database holds few enough for one list. */
export async function listDocuments(supabase: SupabaseClient, userId: string): Promise<ListedDocument[]> {
  const rows = await settle(
    supabase.from("saved_documents").select("id, name, saved_at").eq("user_id", userId)
      .order("saved_at", { ascending: false }).order("id").abortSignal(AbortSignal.timeout(LONGEST_WAIT_MS)),
  );
  if (!Array.isArray(rows)) throw new LibraryError("unexpected");
  return rows.map((row) => {
    if (!isListed(row)) throw new LibraryError("unexpected");
    return { id: row.id, name: row.name, savedAt: row.saved_at };
  });
}

/** A saved document, only if its whole analysis still passes the source check against its text. */
export async function openDocument(supabase: SupabaseClient, userId: string, id: string): Promise<SavedDocument> {
  if (!isId(id)) throw new LibraryError("gone");
  const rows = await settle(
    supabase.from("saved_documents").select("id, name, saved_at, text, freelance_agreement, reading_notes, analysis")
      .eq("id", id).eq("user_id", userId).abortSignal(AbortSignal.timeout(LONGEST_WAIT_MS)),
  );
  if (!Array.isArray(rows)) throw new LibraryError("unexpected");
  if (rows.length === 0) throw new LibraryError("gone");

  const { text, freelance_agreement: answer, reading_notes: notes, analysis, ...listed } = rows[0] as Record<string, unknown>;
  if (
    !isListed(listed) || typeof text !== "string" || !FREELANCE_ANSWERS.includes(answer as FreelanceAnswer) ||
    !Array.isArray(notes) || !notes.every(isReadNote) ||
    !isAnalysisOf(text, analysis) || analysis.untuned !== (answer !== "yes")
  ) throw new LibraryError("damaged");
  return { id: listed.id, name: listed.name, savedAt: listed.saved_at, text, freelanceAgreement: answer as FreelanceAnswer, notes, analysis };
}

/** One that has already gone, perhaps in another tab, counts as deleted. One that is still there never does. */
export async function deleteDocument(supabase: SupabaseClient, userId: string, id: string): Promise<void> {
  const rows = await settle(
    supabase.from("saved_documents").delete().eq("id", id).eq("user_id", userId).select("id").abortSignal(AbortSignal.timeout(LONGEST_WAIT_MS)),
  );
  // Row-level security skips a row it won't delete and reports no error.
  if (!(Array.isArray(rows) && rows.length > 0) && await isThere(supabase, userId, id)) throw new LibraryError("unexpected");
}

async function isThere(supabase: SupabaseClient, userId: string, id: string): Promise<boolean> {
  const rows = await settle(supabase.from("saved_documents").select("id").eq("id", id).eq("user_id", userId).abortSignal(AbortSignal.timeout(LONGEST_WAIT_MS)));
  if (!Array.isArray(rows)) throw new LibraryError("unexpected");
  return rows.length > 0;
}

/** The file's name, or how pasted text begins. */
export function suggestName(fileName: string | null, text: string): string {
  const firstLine = text.split(/[\r\n]/).find((line) => line.trim()) ?? "";
  const longest = fileName ? MAX_NAME_LENGTH : SUGGESTED_NAME_LENGTH;
  // By whole characters, so an emoji is never cut in half.
  return [...tidyName(fileName ?? firstLine)].slice(0, longest).join("").trim();
}

export function tidyName(name: string): string {
  return name.replace(/[\s\p{Cc}]+/gu, " ").trim();
}

/** What is wrong with a name before it is sent, or null. */
export function problemWithName(name: string): string | null {
  const { length } = [...tidyName(name)];
  if (length === 0) return "Give it a name first, so you can find it in your library.";
  if (length > MAX_NAME_LENGTH) return `That name is ${length} characters long, and the limit is ${MAX_NAME_LENGTH}. Shorten it.`;
  return null;
}

const NOT_SAVED = "Something went wrong, so this wasn't saved. Try again.";
const SAVE_EXPLANATIONS: Partial<Record<LibraryFailure, string>> = {
  full: `Your library already has ${MAX_SAVED_DOCUMENTS} documents, which is the most Redline allows, so this wasn't saved. Open your library in a new tab and delete one you don't need, then come back and save this.`,
  "too-big": "This result is too big for the library, so it wasn't saved. Copy anything you want to keep.",
  unstorable: "This contract has a character in it that the library can't store. Redline won't change a contract's text, so this wasn't saved. Copy anything you want to keep.",
  "signed-out": "You've been signed out, so this wasn't saved. Sign in again, then save it.",
  offline: "Redline didn't get an answer, so it can't tell whether this was saved. Check your internet connection, then press save again. You won't get two copies.",
};

/** Why a result wasn't saved, for the person who asked. */
export function explainSaveError(error: unknown): string {
  return SAVE_EXPLANATIONS[reasonOf(error)] ?? NOT_SAVED;
}

const DELETE_EXPLANATIONS: Partial<Record<LibraryFailure, string>> = {
  "signed-out": "You've been signed out, so this wasn't deleted. Sign in again, then delete it.",
  offline: "Redline didn't get an answer, so it can't tell whether this was deleted. Check your internet connection, then press delete again.",
};

/** Why a document wasn't deleted, for the person who asked. */
export function explainDeleteError(error: unknown): string {
  return DELETE_EXPLANATIONS[reasonOf(error)] ?? "Something went wrong, so this wasn't deleted. Try again.";
}

type Reply = { data: unknown; error: PostgrestError | null; status: number };

async function settle(request: PromiseLike<Reply>): Promise<unknown> {
  const { data, error, status } = await request;
  if (!error) return data;
  if (error.code === "SD200") throw new LibraryError("full");
  if (error.code === "23514") throw new LibraryError("too-big");
  if (status === 401) throw new LibraryError("signed-out");
  // The client reports a request that got no answer as status 0.
  throw new LibraryError(status === 0 ? "offline" : "unexpected");
}

function isListed(row: unknown): row is { id: string; name: string; saved_at: string } {
  const { id, name, saved_at: savedAt } = (row ?? {}) as Record<string, unknown>;
  return typeof id === "string" && typeof name === "string" && name.trim() !== "" &&
    typeof savedAt === "string" && !Number.isNaN(Date.parse(savedAt));
}

function isId(value: string): boolean {
  return /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}
