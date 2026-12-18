"use client";

import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Flag, SourceSentence } from "../../lib/analysis/types.ts";
import { splitIntoBlocks } from "../../lib/text-layout.ts";
import type { Range } from "../../lib/text-layout.ts";
import styles from "./contract-sheet.module.css";

/**
 * A flag's tab, open. A flag has a tab in each block of text it quotes from, so
 * every tinted sentence has one beside it. `arrived` says how the person got
 * here, and is missing for the tab that starts open.
 */
export type OpenTab = { flag: number; block: number; arrived?: "press" | "jump" };

/** `flags` are indexes into the list of flags, worst first. */
type Piece = Range & { flags: number[] };
type Block = { number: string; heading: boolean; pieces: Piece[]; tabs: number[] };

type SheetProps = {
  text: string;
  flags: Flag[];
  open: OpenTab | null;
  onOpen: (tab: OpenTab) => void;
  /** Goes to a flag's main sentence, wherever that is. */
  onJump: (flag: number) => void;
};

const TAB_GAP = 8;
/** What the note may grow by, in rem, when it says whether the wording was copied. */
const NOTE_GROWTH = 7;

/** The tab at a flag's main sentence. */
export function firstTab(text: string, flags: Flag[], flag: number): OpenTab {
  return { flag, block: blockOf(splitIntoBlocks(text), flags[flag]!.sources[0]!) };
}

/** The document on paper, every character in order, with each flag stuck to its edge at the line it is about. */
export function ContractSheet({ text, flags, open, onOpen, onJump }: SheetProps) {
  const blocks = useMemo(() => layOut(text, flags), [text, flags]);
  const sheet = useRef<HTMLDivElement>(null);
  const noteId = useId();

  const arrange = useCallback(() => {
    if (sheet.current) arrangeSheet(sheet.current);
  }, []);

  useLayoutEffect(() => {
    arrange();
    if (!open?.arrived || !sheet.current) return;
    const tab = sheet.current.querySelector<HTMLElement>("[aria-expanded=true]");
    const note = sheet.current.querySelector<HTMLElement>(`.${styles.note}`);
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (open.arrived === "jump") {
      tab?.focus({ preventScroll: true });
      // Whichever is higher, so the note is never left above the top of the screen.
      const noteFirst = note && tab && note.getBoundingClientRect().top < tab.getBoundingClientRect().top;
      (noteFirst ? note : tab)?.scrollIntoView({ block: "start", behavior });
    } else {
      note?.scrollIntoView({ block: "nearest", behavior });
    }
  }, [arrange, blocks, open]);

  useEffect(() => {
    let width = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (entry!.contentRect.width === width) return;
      width = entry!.contentRect.width;
      arrange();
    });
    observer.observe(sheet.current!);
    void document.fonts.ready.then(arrange);
    return () => observer.disconnect();
  }, [arrange]);

  function moveBetweenTabs(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const tabs = [...sheet.current!.querySelectorAll<HTMLElement>(`.${styles.tab}`)];
    const next = tabs[tabs.indexOf(event.currentTarget) + step];
    if (next) onOpen({ flag: Number(next.dataset.flag), block: Number(next.dataset.block), arrived: "jump" });
  }

  const opened = open && flags[open.flag];
  return (
    <div className={styles.wrap}>
      <div ref={sheet} className={styles.sheet}>
        {blocks.map(({ number, heading, pieces, tabs }, index) => (
          <div key={index} className={styles.block} data-flagged={tabs.length > 0 || undefined}>
            <p className={`${number ? styles.numbered : ""} ${heading ? styles.heading : ""}`}>
              {number && <span className={styles.number}>{number}</span>}
              <span>
                {pieces.map((piece) => <TextPiece key={piece.start} text={text} piece={piece} flags={flags} open={open} />)}
              </span>
            </p>
            {tabs.length > 0 && (
              <div className={styles.tabs}>
                {tabs.map((flag) => {
                  const { severity, gist } = flags[flag]!;
                  const isOpen = open?.flag === flag && open.block === index;
                  return (
                    <button
                      key={flag}
                      type="button"
                      className={styles.tab}
                      data-severity={severity}
                      data-flag={flag}
                      data-block={index}
                      style={{ "--order": Math.min(flag, 8) } as React.CSSProperties}
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? noteId : undefined}
                      onClick={() => onOpen({ flag, block: index, arrived: "press" })}
                      onKeyDown={moveBetweenTabs}
                    >
                      <span className={styles.severity}>{severity}</span>
                      <span className={styles.gist}>{gist}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {open?.block === index && opened && (
              <Note
                key={open.flag}
                id={noteId}
                flag={opened}
                rank={open.flag}
                total={flags.length}
                elsewhere={opened.sources.filter((source) => blockOf(blocks.map(rangeOf), source) !== index)}
                onJump={onJump}
                onShow={(source) => onOpen({ flag: open.flag, block: blockOf(blocks.map(rangeOf), source), arrived: "jump" })}
              />
            )}
          </div>
        ))}
      </div>
      <p role="status" className={styles.unseen}>
        {open?.arrived && opened && `${opened.severity}, ${open.flag + 1} of ${flags.length}. ${opened.claim}`}
      </p>
    </div>
  );
}

function TextPiece({ text, piece, flags, open }: { text: string; piece: Piece; flags: Flag[]; open: OpenTab | null }) {
  const words = text.slice(piece.start, piece.end);
  if (piece.flags.length === 0) return <Fragment>{words}</Fragment>;
  const isOpen = open !== null && piece.flags.includes(open.flag);
  // Where flags share a sentence it takes the colour of the open one, else of the worst.
  const { severity } = flags[isOpen ? open.flag : piece.flags[0]!]!;
  return (
    <mark data-flags={piece.flags.join(" ")} data-severity={severity} className={isOpen ? styles.open : undefined}>
      {words}
    </mark>
  );
}

type NoteProps = {
  id: string;
  flag: Flag;
  rank: number;
  total: number;
  /** The sentences the flag rests on that aren't in the text beside this note. */
  elsewhere: SourceSentence[];
  onJump: (flag: number) => void;
  onShow: (source: SourceSentence) => void;
};

function Note({ id, flag, rank, total, elsewhere, onJump, onShow }: NoteProps) {
  return (
    <div
      id={id}
      role="group"
      aria-label={`${flag.severity}: ${flag.gist}`}
      className={styles.note}
      data-severity={flag.severity}
      data-elsewhere={elsewhere.length > 0 || undefined}
    >
      <p className={styles.noteHead}>
        <span className={styles.severity}>{flag.severity}</span>
        <span className={styles.rank}>{rank + 1} of {total}{total > 1 && ", worst first"}</span>
      </p>
      <div className={styles.noteBody}>
        <p>{flag.claim}</p>
        {flag.notCovered && <p>{flag.notCovered}</p>}
        {flag.dependsOn && <p>{flag.dependsOn}</p>}
        {elsewhere.length > 0 && (
          <div className={styles.elsewhere}>
            <p>This flag also rests on {elsewhere.length === 1 ? "a sentence" : "sentences"} elsewhere in your contract:</p>
            {elsewhere.map((source) => (
              <div key={source.start}>
                <blockquote>{source.text}</blockquote>
                <button type="button" className="link-button" onClick={() => onShow(source)}>Show this sentence</button>
              </div>
            ))}
          </div>
        )}
        <CounterOffer wording={flag.counterOffer} replaces={flag.sources.length === 1 ? "sentence" : "sentences"} />
        {total > 1 && (
          <div className={styles.moves}>
            {rank > 0 && <button type="button" className="link-button" onClick={() => onJump(rank - 1)}>Previous flag</button>}
            {rank < total - 1 && <button type="button" className="link-button" onClick={() => onJump(rank + 1)}>Next flag</button>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Redline's own wording, kept apart from everything the contract says. */
function CounterOffer({ wording, replaces }: { wording: string; replaces: "sentence" | "sentences" }) {
  const headingId = useId();
  const [copied, setCopied] = useState<"yes" | "refused" | null>(null);

  async function copy() {
    // Emptied first, so that a second press is announced too.
    setCopied(null);
    try {
      await navigator.clipboard.writeText(wording);
      setCopied("yes");
    } catch {
      setCopied("refused");
    }
  }

  return (
    <section className={styles.offer} aria-labelledby={headingId}>
      <h3 id={headingId}>Suggested wording</h3>
      <p>
        Redline wrote this to replace the flagged {replaces}. It isn&rsquo;t in your contract.
        {/\[[^\]]+\]/.test(wording) && " Fill in anything in [square brackets] before you send it."}
      </p>
      <p className={styles.wording}>{wording}</p>
      <button type="button" className="button button-secondary" onClick={copy}>Copy this wording</button>
      <p role="status" className={styles.copied}>
        {copied === "yes" && "Copied to your clipboard."}
        {copied === "refused" && "Your browser didn\u2019t let Redline copy this. Select the wording above and copy it yourself."}
      </p>
    </section>
  );
}

/**
 * Puts each tab at the line it is about, and the note where it fits. Tabs in one
 * block that would overlap are stacked, and the block grows to hold them, so a tab
 * never leaves its own paragraph. The note goes beside the sheet, under its tab or
 * above it, if nothing is in the way and it fits in the window. Otherwise it goes under the paragraph.
 */
function arrangeSheet(sheet: HTMLElement) {
  const tabs = [...sheet.querySelectorAll<HTMLElement>(`.${styles.tab}`)];
  let column: HTMLElement | null = null;
  let bottom = 0;
  for (const tab of tabs) {
    const block = tab.closest<HTMLElement>(`.${styles.block}`)!;
    if (tab.parentElement !== column) {
      column = tab.parentElement;
      bottom = 0;
    }
    const sentence = block.querySelector(`mark[data-flags~="${tab.dataset.flag}"]`);
    const line = sentence ? sentence.getClientRects()[0]!.top - block.getBoundingClientRect().top : 0;
    const top = Math.max(line, bottom > 0 ? bottom + TAB_GAP : 0);
    tab.style.marginTop = `${top - bottom}px`;
    bottom = top + tab.offsetHeight;
  }

  const note = sheet.querySelector<HTMLElement>(`.${styles.note}`);
  if (!note) return;
  delete note.dataset.beside;
  note.style.top = note.style.bottom = "";
  if (note.dataset.elsewhere || !window.matchMedia("(min-width: 75rem)").matches) return;

  // Measured beside the sheet, where it takes no room from the text.
  note.dataset.beside = "true";
  const at = tabs.findIndex((tab) => tab.getAttribute("aria-expanded") === "true");
  const tab = tabs[at]!.getBoundingClientRect();
  const block = note.parentElement!.getBoundingClientRect();
  const below = tabs[at + 1]?.getBoundingClientRect().top ?? sheet.getBoundingClientRect().bottom;
  const above = tabs[at - 1]?.getBoundingClientRect().bottom ?? sheet.getBoundingClientRect().top;
  const room = note.offsetHeight + TAB_GAP + NOTE_GROWTH * parseFloat(getComputedStyle(document.documentElement).fontSize);
  // In this narrow column a long note can outgrow the window, and then it reads better under the paragraph.
  const fits = tab.height + room <= window.innerHeight;
  // Held by the edge that touches the tab, so it grows away from it.
  if (fits && tab.bottom + room <= below) note.style.top = `${tab.bottom - block.top}px`;
  else if (fits && tab.top - room >= above) note.style.bottom = `${block.bottom - tab.top}px`;
  else delete note.dataset.beside;
}

/** Cuts each block where a flagged sentence starts or ends. Flags may share sentences. */
function layOut(text: string, flags: Flag[]): Block[] {
  const sentences = flags.flatMap(({ sources }, flag) => sources.map(({ start, end }) => ({ start, end, flag })));
  return splitIntoBlocks(text).map((range) => {
    const words = text.slice(range.start, range.end);
    // A clause number such as "10.3" or "4." hangs beside its clause.
    const number = /^\d{1,3}(?:\.\d{1,3})*\.?(?=\s+\S)/.exec(words)?.[0] ?? "";
    const isClause = number.includes(".");
    const from = isClause ? range.start + /^\S+\s+/.exec(words)![0].length : range.start;
    const inBlock = sentences.filter(({ start, end }) => start < range.end && end > from);
    const cuts = new Set([from, range.end]);
    for (const { start, end } of inBlock) {
      for (const cut of [start, end]) if (cut > from && cut < range.end) cuts.add(cut);
    }
    const edges = [...cuts].sort((a, b) => a - b);
    const pieces = edges.slice(1).map((end, i) => {
      const start = edges[i]!;
      const covering = inBlock.filter((sentence) => sentence.start < end && sentence.end > start);
      return { start, end, flags: [...new Set(covering.map(({ flag }) => flag))].sort((a, b) => a - b) };
    });
    const starting = inBlock.filter(({ start }) => start >= range.start).sort((a, b) => a.start - b.start || a.flag - b.flag);
    return {
      number: isClause ? number : "",
      heading: /\p{Lu}{2}/u.test(words) && !/\p{Ll}/u.test(words),
      pieces,
      tabs: [...new Set(starting.map(({ flag }) => flag))],
    };
  });
}

/** The block a sentence starts in. */
function blockOf(blocks: Range[], { start }: SourceSentence): number {
  return blocks.findIndex((block) => start < block.end);
}

function rangeOf({ pieces }: Block): Range {
  return { start: pieces[0]!.start, end: pieces.at(-1)!.end };
}
