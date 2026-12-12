"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { openDocument, reasonOf } from "../../../../lib/library.ts";
import type { SavedDocument } from "../../../../lib/library.ts";
import { useAccount } from "../../../components/account-provider.tsx";
import { AnalysisResult } from "../../../components/analysis-result.tsx";
import { ReadingNotes, ResultHead, ScreenTitle } from "../../../components/result-parts.tsx";
import { DeleteDocument, FailedToLoad, NeedsAccount, SavedOn, troubleFrom } from "../parts.tsx";
import styles from "../library.module.css";

export function SavedDocumentScreen({ id }: { id: string }) {
  const account = useAccount();
  if (account.status !== "signed-in") return <NeedsAccount />;
  // Another person, or another document, starts from nothing.
  return <Reopened key={`${account.userId} ${id}`} supabase={account.supabase} userId={account.userId} id={id} />;
}

type Loaded =
  | { state: "loading" | "gone" | "damaged" | "deleted" }
  | { state: "failed"; trouble: ReturnType<typeof troubleFrom> }
  | { state: "ready"; document: SavedDocument };

function Reopened({ supabase, userId, id }: { supabase: SupabaseClient; userId: string; id: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    openDocument(supabase, userId, id).then(
      (document) => current && setLoaded({ state: "ready", document }),
      (error) => {
        if (!current) return;
        const reason = reasonOf(error);
        setLoaded(reason === "gone" || reason === "damaged" ? { state: reason } : { state: "failed", trouble: troubleFrom(error) });
      },
    );
    return () => { current = false; };
  }, [supabase, userId, id, attempt]);

  const back = <Link href="/app/library">Back to your library</Link>;
  const deleteButton = (name: string | null) => (
    <DeleteDocument supabase={supabase} userId={userId} id={id} name={name} className="button button-secondary" onDeleted={() => setLoaded({ state: "deleted" })} />
  );

  if (loaded.state === "ready") {
    const { document } = loaded;
    return (
      <div className={styles.result}>
        <ResultHead
          analysis={document.analysis}
          name={document.name}
          detail={<>Saved <SavedOn date={document.savedAt} />. This is the result as it was then. If you&rsquo;ve changed your red lines since, it doesn&rsquo;t use the new ones.</>}
        >
          {back}
          {deleteButton(document.name)}
        </ResultHead>
        <ReadingNotes notes={document.notes} />
        <AnalysisResult key={document.id} text={document.text} analysis={document.analysis} />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {loaded.state === "loading" && (
        <>
          <ScreenTitle>Saved document</ScreenTitle>
          <p role="status" className="sheet">Opening your document…</p>
        </>
      )}
      {loaded.state === "failed" && (
        <>
          <ScreenTitle>Saved document</ScreenTitle>
          <FailedToLoad what="this document" trouble={loaded.trouble} supabase={supabase} onRetry={() => { setLoaded({ state: "loading" }); setAttempt(attempt + 1); }} />
        </>
      )}
      {loaded.state === "gone" && (
        <>
          <ScreenTitle focused>That document isn&rsquo;t in your library</ScreenTitle>
          <p>It may have been deleted. If someone sent you this link, only the person who saved the document can open it.</p>
        </>
      )}
      {loaded.state === "damaged" && (
        <>
          <ScreenTitle focused>Redline can&rsquo;t show this result</ScreenTitle>
          <div className="notice">
            <p>The saved copy is damaged. Part of it is missing, or a sentence it quotes isn&rsquo;t in the saved contract word for word.</p>
            <p>Redline isn&rsquo;t showing any of it, because the rest could mislead you. This says nothing about whether the contract is a good one. To get a result you can check, <Link href="/app">check the contract again</Link> from your own copy.</p>
          </div>
          {deleteButton(null)}
        </>
      )}
      {loaded.state === "deleted" && (
        <>
          <ScreenTitle focused>Document deleted</ScreenTitle>
          <p>Its text and result are no longer in your library.</p>
        </>
      )}
      <p>{back}</p>
    </div>
  );
}
