"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { wordsOf } from "../../lib/flag-words.ts";
import type { Sample } from "../../lib/sample.ts";
import styles from "./landing.module.css";

const NOTE_ID = "sample-note";
const GAP = 8;

/**
 * The invented agreement on paper, with a tab for each flag stuck to its edge.
 * Pressing a tab opens its note and tints its sentence. The worst flag is open
 * in the HTML and every flag is listed in full below, so nothing needs a script.
 */
export function SampleSheet({ sample: { title, parties, clauses, analysis: { flags } } }: { sample: Sample }) {
  const [open, setOpen] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const tabs = useRef(new Map<number, HTMLButtonElement>());
  const note = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const inOrder = clauses.flatMap(({ flag }) => flag ?? []);

  const place = useCallback(() => {
    const tab = tabs.current.get(open);
    // Nothing to place once the page has been left, which is when fonts or a resize can still call this.
    if (wrap.current && note.current && tab) placeNote(wrap.current, note.current, tab);
  }, [open]);

  useLayoutEffect(() => {
    place();
    if (!pressed.current || note.current!.dataset.placed === "beside") return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    note.current!.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [place]);

  useEffect(() => {
    const observer = new ResizeObserver(place);
    observer.observe(wrap.current!);
    void document.fonts.ready.then(place);
    return () => observer.disconnect();
  }, [place]);

  function press(flag: number) {
    pressed.current = true;
    setOpen(flag);
  }

  function moveBetweenTabs(event: KeyboardEvent, flag: number) {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    const next = inOrder[inOrder.indexOf(flag) + step];
    if (step === 0 || next === undefined) return;
    event.preventDefault();
    tabs.current.get(next)!.focus();
    press(next);
  }

  const opened = flags[open]!;
  return (
    <div ref={wrap} className={styles.sheetWrap}>
      <article className={styles.sheet} aria-labelledby="sample-title">
        <h2 id="sample-title" className={styles.docTitle}>{title}</h2>
        <p className={styles.docParties}>{parties}</p>
        {clauses.map(({ number, text, flag }) => (
          <div key={number} className={styles.clause} data-severity={flag === null ? undefined : flags[flag]!.severity} data-open={flag === open || undefined}>
            <span className={styles.number}>{number}</span>
            <p className={styles.text}>{text}</p>
            {flag !== null && (
              <button
                ref={(tab) => { if (tab) tabs.current.set(flag, tab); else tabs.current.delete(flag); }}
                type="button"
                className={styles.tab}
                style={{ "--order": flag } as CSSProperties}
                aria-expanded={flag === open}
                aria-controls={NOTE_ID}
                onClick={() => press(flag)}
                onKeyDown={(event) => moveBetweenTabs(event, flag)}
              >
                <span className={styles.severity}>{flags[flag]!.severity}</span>
                <span className={styles.gist}>{flags[flag]!.gist}</span>
              </button>
            )}
          </div>
        ))}
      </article>
      <div ref={note} id={NOTE_ID} className={styles.note} data-severity={opened.severity} role="region" aria-live="polite" aria-label="Open flag">
        <p className={styles.noteHead}>
          <span className={styles.severity}>{opened.severity}</span>
          <span className={styles.rank}>{open + 1} of {flags.length}, worst first</span>
        </p>
        <p className={styles.noteClaim}>{wordsOf(opened)}</p>
        <p className={styles.noteFrom}>From clause {clauses.find(({ flag }) => flag === open)!.number}, tinted on the sheet.</p>
      </div>
    </div>
  );
}

/**
 * Tabs never move off their lines. On a wide screen the note goes in the free
 * space below its tab, else above it. Otherwise it stays under the sheet.
 */
function placeNote(wrap: HTMLElement, note: HTMLElement, tab: HTMLElement) {
  note.style.top = "";
  note.dataset.placed = "under";
  if (!window.matchMedia("(min-width: 75rem)").matches) return;

  note.dataset.placed = "beside";
  const origin = wrap.getBoundingClientRect().top;
  const edges = [...wrap.querySelectorAll(`.${styles.tab}`)].map((other) => other.getBoundingClientRect());
  const own = tab.getBoundingClientRect();
  const below = Math.min(...edges.filter(({ top }) => top > own.top).map(({ top }) => top - GAP));
  const above = Math.max(origin, ...edges.filter(({ top }) => top < own.top).map(({ bottom }) => bottom + GAP));
  const height = note.offsetHeight;
  if (own.bottom + height <= below) note.style.top = `${own.bottom - origin}px`;
  else if (own.top - height >= above) note.style.top = `${own.top - height - origin}px`;
  else note.dataset.placed = "under";
}
