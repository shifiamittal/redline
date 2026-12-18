"use client";

import { useState } from "react";
import type { Analysis } from "../../lib/analysis/types.ts";
import { ContractSheet, firstTab } from "./contract-sheet.tsx";
import type { OpenTab } from "./contract-sheet.tsx";
import { ContractSummary } from "./contract-summary.tsx";
import { QuestionBox } from "./question-box.tsx";
import { foundNoTerms } from "./result-parts.tsx";
import styles from "./analysis-result.module.css";

/**
 * What an analysis found, beside the document it came from. It shows what the
 * server sent and adds no claims of its own. `analysis.flags` are worst first.
 */
export function AnalysisResult({ text, analysis }: { text: string; analysis: Analysis }) {
  const { summary, flags, droppedClaims, noSeriousRisks, untuned } = analysis;
  const noTerms = foundNoTerms(analysis);
  // The worst flag starts open, so that nothing depends on finding the tabs.
  const [open, setOpen] = useState<OpenTab | null>(() => (flags.length > 0 ? firstTab(text, flags, 0) : null));
  const jumpTo = (flag: number) => setOpen({ ...firstTab(text, flags, flag), arrived: "jump" });

  return (
    <div className={styles.layout}>
      {droppedClaims === "serious" && (
        <p className="notice">
          Redline couldn&rsquo;t back at least one of its results with an exact sentence from your contract, so it left that out. It may have been about a serious risk. Read your contract closely before you decide.
        </p>
      )}
      {droppedClaims === "minor" && (
        <p className="notice">
          Redline left out at least one minor result because it couldn&rsquo;t match it to an exact sentence in your contract.
        </p>
      )}
      {untuned && (
        <p className="notice">
          Redline is tuned for freelance agreements, and you didn&rsquo;t say this was one. It ran the same checks, but rely on this result less.
        </p>
      )}

      <ContractSummary summary={summary} />

      <section className={styles.overview} aria-label="Result">
        <div className={styles.found}>
          {noTerms && (
            <p className={styles.lead}>
              Redline found no contract terms in this text, so it can&rsquo;t tell you whether there are risks. Make sure you added the whole contract.
            </p>
          )}
          {noSeriousRisks && !noTerms && <p className={styles.verdict}>We found no serious risks in what we checked.</p>}
          {flags.length > 0 ? (
            <>
              <p className={styles.lead}>
                {noSeriousRisks && "Anything flagged below is minor. "}
                Press a flag to see it in your contract, beside the sentence it comes from.
              </p>
              <ol className={styles.flags} aria-label="Flags, worst first">
                {flags.map((flag, index) => (
                  <li key={index}>
                    <button type="button" className={styles.flag} data-severity={flag.severity} onClick={() => jumpTo(index)}>
                      <span className={styles.severity}>{flag.severity}</span>
                      <span className={styles.gist}>{flag.gist}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            !noSeriousRisks && <p className={styles.lead}>Redline has no flag it can show you with its sentence.</p>
          )}
          <p className={styles.limits}>Redline can miss things, and it can misread a sentence it quotes. Read your contract yourself before you decide.</p>
        </div>
        <Checks analysis={analysis} />
      </section>

      <QuestionBox text={text} />

      <section className={styles.document} aria-labelledby="document-title">
        <h2 id="document-title" className={styles.documentTitle}>Your contract</h2>
        <ContractSheet text={text} flags={flags} open={open} onOpen={setOpen} onJump={jumpTo} />
      </section>
    </div>
  );
}

/**
 * Every check that ran, from the analysis and not from the person's list, which
 * may have changed since. When there was nothing serious they are in one list,
 * because that result only means something beside all of them.
 */
function Checks({ analysis }: { analysis: Analysis }) {
  const { checks, flags, noSeriousRisks, droppedClaims } = analysis;
  const flagged = new Set(flags.flatMap((flag) => [flag.checkId, ...flag.alsoUnder ?? []]));
  const withFlag = noSeriousRisks ? [] : checks.filter((check) => flagged.has(check.id));
  const rest = noSeriousRisks ? checks : checks.filter((check) => !flagged.has(check.id));
  const complete = droppedClaims === "none";

  return (
    <div className={styles.checks}>
      {withFlag.length > 0 && (
        <>
          <h2>Checked and flagged</h2>
          <ul>{withFlag.map(({ id, text }) => <li key={id}>{text}</li>)}</ul>
        </>
      )}
      {rest.length > 0 && (
        <>
          <h2>{foundNoTerms(analysis) ? "What Redline looked for" : noSeriousRisks ? "What we checked" : complete ? "Also checked, nothing flagged" : "Also checked, with no flag to show"}</h2>
          <ul>
            {rest.map(({ id, text }) => (
              <li key={id}>{text}{flagged.has(id) && " (flagged as Low)"}</li>
            ))}
          </ul>
          {!complete && <p>Redline left a result out, so your contract may still contain one of these.</p>}
        </>
      )}
    </div>
  );
}
