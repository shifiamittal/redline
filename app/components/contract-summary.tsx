"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Summary, SummaryPoint } from "../../lib/analysis/types.ts";
import styles from "./contract-summary.module.css";

/** How many points show before the person asks for the rest, so the flags stay close. */
const SHOWN_FIRST = 3;

/**
 * What the contract says, each point with the sentences it rests on: beside it on
 * a wide screen, and opened under it on a narrow one.
 */
export function ContractSummary({ summary: { points, someDropped } }: { summary: Summary }) {
  const [showAll, setShowAll] = useState(false);
  const firstHidden = useRef<HTMLLIElement>(null);
  const titleId = useId();
  const listId = useId();

  // Reading goes on from the points that just appeared, not from after them.
  useEffect(() => {
    if (showAll) firstHidden.current?.focus();
  }, [showAll]);

  return (
    <section className={styles.summary} aria-labelledby={titleId}>
      <h2 id={titleId}>What you&rsquo;d be agreeing to</h2>
      {points.length === 0 ? (
        <p>Redline has no summary to show you, because it has no point it can back with an exact sentence from your contract.</p>
      ) : (
        <>
          <ul id={listId} className={styles.points}>
            {points.map((point, index) => (
              <Point key={index} point={point} hidden={!showAll && index >= SHOWN_FIRST} ref={index === SHOWN_FIRST ? firstHidden : undefined} />
            ))}
          </ul>
          {points.length > SHOWN_FIRST && (
            <button type="button" className={`link-button ${styles.more}`} aria-expanded={showAll} aria-controls={listId} onClick={() => setShowAll(!showAll)}>
              {showAll ? `Show only the first ${SHOWN_FIRST} points` : `Show all ${points.length} points`}
            </button>
          )}
          {someDropped && <p>Redline left part of this summary out, because it couldn&rsquo;t back it with an exact sentence from your contract.</p>}
        </>
      )}
    </section>
  );
}

type PointProps = { point: SummaryPoint; hidden: boolean; ref?: React.Ref<HTMLLIElement> | undefined };

function Point({ point: { claim, sources }, hidden, ref }: PointProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li ref={ref} tabIndex={-1} hidden={hidden} className={styles.point}>
      <p id={`${id}-claim`} className={styles.claim}>{claim}</p>
      <button type="button" className={`link-button ${styles.toggle}`} aria-expanded={open} aria-controls={`${id}-sources`} aria-describedby={`${id}-claim`} onClick={() => setOpen(!open)}>
        {open ? "Hide" : "Show"} the {sources.length === 1 ? "sentence" : `${sources.length} sentences`} behind this
      </button>
      <div id={`${id}-sources`} className={styles.sources} data-open={open || undefined}>
        {sources.map((source, index) => <blockquote key={index}>{source.text}</blockquote>)}
      </div>
    </li>
  );
}
