"use client";

import { useMemo, useRef, useState } from "react";
import type { Analysis, Flag } from "../../lib/analysis/types.ts";
import { splitIntoBlocks } from "../../lib/text-layout.ts";
import styles from "./analysis-result.module.css";

/**
 * The flags and the document they came from. Colours come from `--mark` and
 * `--mark-line`, which are neutral until flags carry a severity.
 */
export function AnalysisResult({ text, analysis }: { text: string; analysis: Analysis }) {
  const { flags, claimsDropped } = analysis;
  const [open, setOpen] = useState<string | null>(null);
  const sheet = useRef<HTMLDivElement>(null);

  function show(source: string) {
    setOpen(source);
    const mark = sheet.current?.querySelector<HTMLElement>(`[data-sources~="${source}"]`);
    if (!mark) return;
    mark.focus({ preventScroll: true });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    mark.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }

  return (
    <div className={styles.layout}>
      <section className={styles.flags} aria-label="Flags">
        {flags.length > 0 ? (
          <p>Under each flag is the sentence it comes from. Read it and decide whether you agree.</p>
        ) : (
          <p>This doesn&rsquo;t mean the contract is fine. Read it yourself before you decide.</p>
        )}
        {claimsDropped && (
          <p className="notice">
            Redline left something out because it couldn&rsquo;t match it to an exact sentence in your contract. There may be a risk that isn&rsquo;t shown here.
          </p>
        )}
        {flags.length > 0 && (
          <ol className={styles.list}>
            {flags.map((flag, index) => (
              <FlagItem key={index} flag={flag} index={index} onShow={show} />
            ))}
          </ol>
        )}
      </section>
      <section className={styles.document} aria-labelledby="document-title">
        <h2 id="document-title" className={styles.documentTitle}>Your contract</h2>
        <div ref={sheet} className={styles.sheet}>
          <DocumentText text={text} flags={flags} open={open} />
        </div>
      </section>
    </div>
  );
}

function FlagItem({ flag, index, onShow }: { flag: Flag; index: number; onShow: (source: string) => void }) {
  return (
    <li className={styles.flag}>
      <p className={styles.claim}>{flag.claim}</p>
      {flag.sources.map((source, i) => (
        <div key={i} className={styles.source}>
          <blockquote>{source.text}</blockquote>
          <button type="button" className="link-button" onClick={() => onShow(sourceId(index, i))}>
            Show this sentence in the contract
          </button>
        </div>
      ))}
    </li>
  );
}

/** `sources` are the flagged sentences covering a piece, `starting` those that begin with it. */
type Piece = { start: number; end: number; sources: string[]; starting: string[] };

/**
 * The document's text, every character in order. Only the line ends that fell
 * where a line was full are left for the browser to re-flow.
 */
function DocumentText({ text, flags, open }: { text: string; flags: Flag[]; open: string | null }) {
  const blocks = useMemo(() => layOut(text, flags), [text, flags]);
  return blocks.map((pieces, i) => (
    <p key={i}>
      {pieces.map(({ start, end, sources, starting }) =>
        sources.length === 0 ? (
          text.slice(start, end)
        ) : (
          <mark
            key={start}
            className={open && sources.includes(open) ? styles.open : undefined}
            {...(starting.length > 0 && { "data-sources": starting.join(" "), tabIndex: -1 })}
          >
            {text.slice(start, end)}
          </mark>
        ),
      )}
    </p>
  ));
}

/** Cuts each block where a flagged sentence starts or ends. Flags may share sentences. */
function layOut(text: string, flags: Flag[]): Piece[][] {
  const marks = flags.flatMap((flag, index) =>
    flag.sources.map(({ start, end }, i) => ({ start, end, id: sourceId(index, i) })));
  return splitIntoBlocks(text).map((block) => {
    const cuts = new Set([block.start, block.end]);
    for (const { start, end } of marks) {
      for (const cut of [start, end]) if (cut > block.start && cut < block.end) cuts.add(cut);
    }
    const edges = [...cuts].sort((a, b) => a - b);
    return edges.slice(1).map((end, i) => {
      const start = edges[i]!;
      const covering = marks.filter((mark) => mark.start < end && mark.end > start);
      const starting = covering.filter((mark) => mark.start === start);
      return { start, end, sources: covering.map(({ id }) => id), starting: starting.map(({ id }) => id) };
    });
  });
}

function sourceId(flag: number, source: number): string {
  return `${flag}-${source}`;
}
