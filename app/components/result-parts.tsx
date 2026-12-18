"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { Analysis } from "../../lib/analysis/types.ts";
import { explainNote } from "../../lib/document-messages.ts";
import type { ReadNote } from "../../lib/document-reader.ts";
import styles from "./result-parts.module.css";

/** Focused when it replaces something else, so a screen reader announces the change. */
export function ScreenTitle({ focused = false, children }: { focused?: boolean; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focused) heading.current?.focus();
  }, [focused]);
  return <h1 ref={heading} tabIndex={-1} className={`screen-title ${styles.title}`}>{children}</h1>;
}

/** What a result was called and what can be done with it, above the result itself. */
export function ResultHead({ analysis, name, detail, children }: { analysis: Analysis; name: string; detail?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.head}>
      <div className={styles.about}>
        <ScreenTitle focused>{resultTitle(analysis)}</ScreenTitle>
        <p className="quiet-text">{name}</p>
        {detail && <p className="quiet-text">{detail}</p>}
      </div>
      <div className={styles.actions}>{children}</div>
    </div>
  );
}

/**
 * Nothing was flagged, summed up or dropped, so there may have been no contract
 * to check. "No serious risks" would then clear a text that has no terms in it.
 */
export function foundNoTerms({ flags, summary, droppedClaims }: Analysis): boolean {
  return flags.length === 0 && droppedClaims === "none" && summary.points.length === 0 && !summary.someDropped;
}

function resultTitle(analysis: Analysis): string {
  const { flags, noSeriousRisks } = analysis;
  if (foundNoTerms(analysis)) return "No contract terms found";
  if (flags.length === 0) return noSeriousRisks ? "Nothing flagged" : "No flags to show";
  const kind = noSeriousRisks ? "minor flag" : "flag";
  return `${flags.length} ${kind}${flags.length === 1 ? "" : "s"} to read`;
}

/** Where the text Redline read isn't what the person sees in their own file. */
export function ReadingNotes({ notes }: { notes: ReadNote[] }) {
  if (!notes.length) return null;
  return (
    <div className="notice">
      <p><strong>Before you rely on this, compare it with your own copy.</strong></p>
      {notes.map((note) => <p key={note}>{explainNote(note)}</p>)}
    </div>
  );
}
