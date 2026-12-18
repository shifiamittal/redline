"use client";

import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteDocument, explainDeleteError, reasonOf } from "../../../lib/library.ts";
import type { LibraryFailure } from "../../../lib/library.ts";
import { ConfirmDialog } from "../../components/confirm-dialog.tsx";
import { ScreenTitle } from "../../components/result-parts.tsx";
import { SignInAgain } from "../../components/sign-in-again.tsx";
import styles from "./library.module.css";

export function SavedOn({ date }: { date: string }) {
  return <time dateTime={date}>{new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>;
}

/** For a copy of Redline with nowhere to save anything. */
export function NeedsAccount() {
  return (
    <div className={styles.screen}>
      <ScreenTitle>Library</ScreenTitle>
      <p className="notice">You need an account to save documents, and this copy of Redline has no account service connected. You can still check a contract here, but you lose its result when you leave it.</p>
    </div>
  );
}

type Trouble = Extract<LibraryFailure, "signed-out" | "offline"> | "unexpected";
export function troubleFrom(error: unknown): Trouble {
  const reason = reasonOf(error);
  return reason === "signed-out" || reason === "offline" ? reason : "unexpected";
}

/** `what` is what couldn't be loaded, such as "your library". */
export function FailedToLoad({ what, trouble, supabase, onRetry }: { what: string; trouble: Trouble; supabase: SupabaseClient; onRetry: () => void }) {
  return (
    <div role="alert" className="notice">
      <p>
        {trouble === "signed-out" && `You’ve been signed out. Sign in again to see ${what}.`}
        {trouble === "offline" && `Redline couldn’t connect, so it can’t show ${what}. Check your internet connection, then try again.`}
        {trouble === "unexpected" && `Redline couldn’t load ${what}. Nothing in it has changed. Wait a minute, then try again.`}
      </p>
      {trouble === "signed-out" ? <SignInAgain supabase={supabase} /> : <button type="button" className="button button-secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

type DeleteProps = {
  supabase: SupabaseClient;
  userId: string;
  id: string;
  /** Null when the saved row is too damaged to trust its name. */
  name: string | null;
  className: string;
  onDeleted: () => void;
};

/** A button that deletes one document, after asking. */
export function DeleteDocument({ supabase, userId, id, name, className, onDeleted }: DeleteProps) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<{ message: string; signedOut: boolean } | null>(null);
  const called = name === null ? "this document" : `“${name}”`;

  async function remove() {
    setDeleting(true);
    setProblem(null);
    try {
      await deleteDocument(supabase, userId, id);
    } catch (error) {
      setProblem({ message: explainDeleteError(error), signedOut: reasonOf(error) === "signed-out" });
      setDeleting(false);
      return;
    }
    setAsking(false);
    setDeleting(false);
    onDeleted();
  }

  return (
    <>
      <button type="button" className={className} aria-label={`Delete ${called}`} onClick={() => { setProblem(null); setAsking(true); }}>Delete</button>
      {asking && (
        <ConfirmDialog
          title={`Delete ${called}?`}
          cancel="Keep it"
          confirm={deleting ? "Deleting…" : "Delete"}
          primary="confirm"
          busy={deleting}
          onCancel={() => setAsking(false)}
          onConfirm={remove}
        >
          <p>This deletes the contract&rsquo;s text and its result from your library. You can&rsquo;t undo it.</p>
          {problem && (
            <div role="alert" className="notice">
              <p>{problem.message}</p>
              {problem.signedOut && <SignInAgain supabase={supabase} />}
            </div>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
