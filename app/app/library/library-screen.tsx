"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listDocuments } from "../../../lib/library.ts";
import type { ListedDocument } from "../../../lib/library.ts";
import { useAccount } from "../../components/account-provider.tsx";
import { DeleteDocument, FailedToLoad, NeedsAccount, SavedOn, troubleFrom } from "./parts.tsx";
import styles from "./library.module.css";

export function LibraryScreen() {
  const account = useAccount();
  if (account.status !== "signed-in") return <NeedsAccount />;
  // A different person signing in starts from nothing.
  return <YourLibrary key={account.userId} supabase={account.supabase} userId={account.userId} />;
}

type Loaded = { state: "loading" } | { state: "failed"; trouble: ReturnType<typeof troubleFrom> } | { state: "ready"; list: ListedDocument[] };

function YourLibrary({ supabase, userId }: { supabase: SupabaseClient; userId: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [deleted, setDeleted] = useState<ListedDocument | null>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let current = true;
    listDocuments(supabase, userId).then(
      (list) => current && setLoaded({ state: "ready", list }),
      (error) => current && setLoaded({ state: "failed", trouble: troubleFrom(error) }),
    );
    return () => { current = false; };
  }, [supabase, userId, attempt]);
  // The row that held the keyboard's place is gone.
  useEffect(() => {
    if (deleted) confirmation.current?.focus();
  }, [deleted]);

  function remove(document: ListedDocument) {
    setLoaded((current) => (current.state === "ready" ? { state: "ready", list: current.list.filter(({ id }) => id !== document.id) } : current));
    setDeleted(document);
  }

  return (
    <div className={styles.screen}>
      <div className={styles.intro}>
        <h1 className="screen-title">Library</h1>
        <p>Documents you chose to save. Open one to read its result again or ask about it.</p>
      </div>
      {deleted && <p ref={confirmation} tabIndex={-1} className={`notice ${styles.deleted}`}>Deleted &ldquo;{deleted.name}&rdquo;. Its text and result are no longer in your library.</p>}
      {loaded.state === "loading" && <p role="status" className="sheet">Loading your library…</p>}
      {loaded.state === "failed" && (
        <FailedToLoad what="your library" trouble={loaded.trouble} supabase={supabase} onRetry={() => { setLoaded({ state: "loading" }); setAttempt(attempt + 1); }} />
      )}
      {loaded.state === "ready" && (loaded.list.length === 0 ? (
        <div className={`sheet ${styles.empty}`}>
          <p>Nothing is saved here. Redline only stores a contract when you press &ldquo;Save to library&rdquo; on its result.</p>
          <p><Link href="/app">Check a contract</Link></p>
        </div>
      ) : (
        <ul className={styles.list}>
          {loaded.list.map((document) => (
            <li key={document.id}>
              <div className={styles.about}>
                <Link href={`/app/library/${document.id}`}>{document.name}</Link>
                <p className="quiet-text">Saved <SavedOn date={document.savedAt} /></p>
              </div>
              <DeleteDocument supabase={supabase} userId={userId} id={document.id} name={document.name} className={`link-button ${styles.delete}`} onDeleted={() => remove(document)} />
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
