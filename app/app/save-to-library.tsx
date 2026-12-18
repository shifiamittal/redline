"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { explainSaveError, problemWithName, reasonOf, saveDocument, suggestName, tidyName } from "../../lib/library.ts";
import type { DocumentToSave } from "../../lib/library.ts";
import { SignInAgain } from "../components/sign-in-again.tsx";
import styles from "./save-to-library.module.css";

type Props = {
  supabase: SupabaseClient;
  userId: string;
  document: Omit<DocumentToSave, "id" | "name"> & { fileName: string | null };
  savedAs: string | null;
  onSaved: (name: string) => void;
};

/** The one place a document is stored, and only when the button is pressed. */
export function SaveToLibrary({ supabase, userId, document, savedAs, onSaved }: Props) {
  const [name, setName] = useState(() => suggestName(document.fileName, document.text));
  const [saving, setSaving] = useState(false);
  const [fault, setFault] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ message: string; signedOut: boolean } | null>(null);
  // The same one for every try, so that a save whose answer was lost isn't made twice.
  const documentId = useRef<string>(null);
  const field = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const wasSaving = useRef(false);
  const id = useId();

  // The button that had the keyboard's place is gone.
  useEffect(() => {
    if (savedAs !== null && wasSaving.current) confirmation.current?.focus();
  }, [savedAs]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const wrong = problemWithName(name);
    setFault(wrong);
    setProblem(null);
    if (wrong) return field.current?.focus();

    setSaving(true);
    wasSaving.current = true;
    const { text, notes, freelanceAgreement, analysis } = document;
    try {
      documentId.current ??= crypto.randomUUID();
      await saveDocument(supabase, userId, { id: documentId.current, name: tidyName(name), text, notes, freelanceAgreement, analysis });
      onSaved(tidyName(name));
    } catch (error) {
      setProblem({ message: explainSaveError(error), signedOut: reasonOf(error) === "signed-out" });
    }
    setSaving(false);
  }

  if (savedAs !== null) {
    return (
      <section className={`sheet ${styles.panel}`} aria-label="Library">
        <p ref={confirmation} tabIndex={-1} className={styles.saved}>Saved to your library as &ldquo;{savedAs}&rdquo;.</p>
        <p><Link href="/app/library">Open your library</Link></p>
      </section>
    );
  }
  return (
    <form className={`sheet ${styles.panel}`} onSubmit={save} noValidate aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>This result isn&rsquo;t saved</h2>
      <p id={`${id}-help`}>You&rsquo;ll lose it when you leave, unless you save it to your library. That stores the contract&rsquo;s text and this result. Nobody else who uses Redline can open them. Your questions and their answers aren&rsquo;t saved.</p>
      <div className={styles.row}>
        <div className={`field ${styles.name}`}>
          <label htmlFor={`${id}-name`}>Name in your library</label>
          <input
            ref={field}
            id={`${id}-name`}
            type="text"
            autoComplete="off"
            value={name}
            readOnly={saving}
            aria-invalid={Boolean(fault)}
            aria-describedby={fault ? `${id}-fault ${id}-help` : `${id}-help`}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <button type="submit" className="button" aria-disabled={saving}>{saving ? "Saving…" : "Save to library"}</button>
      </div>
      {fault && <p id={`${id}-fault`} role="alert" className="field-error">{fault}</p>}
      {problem && (
        <div role="alert" className="notice">
          <p>{problem.message}</p>
          {problem.signedOut && (
            <>
              <p>This result will still be here when you come back, as long as you don&rsquo;t close or reload this tab. Your questions and their answers won&rsquo;t.</p>
              <SignInAgain supabase={supabase} />
            </>
          )}
        </div>
      )}
    </form>
  );
}
