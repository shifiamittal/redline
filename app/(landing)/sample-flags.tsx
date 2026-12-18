import { wordsOf } from "../../lib/flag-words.ts";
import type { Sample } from "../../lib/sample.ts";
import styles from "./landing.module.css";

/** Every flag in the stored result, worst first, then the checks that flagged nothing. */
export function SampleFlags({ sample: { analysis: { flags, checks } } }: { sample: Sample }) {
  const flagged = new Set(flags.flatMap((flag) => [flag.checkId, ...flag.alsoUnder ?? []]));
  return (
    <div className={styles.listSheet}>
      <ol className={styles.flags}>
        {flags.map((flag) => (
          <li key={flag.gist} className={styles.flag} data-severity={flag.severity}>
            <p className={styles.mark}>{flag.severity}</p>
            <div className={styles.flagBody}>
              <p className={styles.claim}>{wordsOf(flag)}</p>
              {flag.sources.map((source) => <blockquote key={source.start} className={styles.quote}>{source.text}</blockquote>)}
              <details className={styles.offer}>
                <summary>Suggested wording</summary>
                <p>Redline wrote this to replace the sentence above. It isn&rsquo;t in the contract.</p>
                <p className={styles.wording}>{flag.counterOffer}</p>
              </details>
            </div>
          </li>
        ))}
      </ol>
      <div className={styles.clearChecks}>
        <h3>Also checked, nothing flagged</h3>
        <ul>
          {checks.filter(({ id }) => !flagged.has(id)).map(({ id, text }) => <li key={id}>{text}</li>)}
        </ul>
        <p>A check that flagged nothing could still have missed something.</p>
      </div>
    </div>
  );
}
