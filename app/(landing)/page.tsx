import type { Metadata } from "next";
import Link from "next/link";
import { preload } from "react-dom";
import { clauseFlaggedBy, SAMPLE } from "../../lib/sample.ts";
import { SiteFooter } from "../components/site-footer.tsx";
import { Wordmark } from "../components/wordmark.tsx";
import { CheckContractButton, OpenAppIfSignedIn, SignInLink } from "./account-links.tsx";
import { SampleFlags } from "./sample-flags.tsx";
import { SampleSheet } from "./sample-sheet.tsx";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: { absolute: "Redline: see what in a contract could cost you" },
  description: "Give Redline a freelance contract. It flags clauses that could cost you money, work or future income, worst first, with the exact sentence behind each flag. Free.",
};

const FONTS = ["literata-latin", "atkinson-hyperlegible-next-latin"];
const MADE_ON = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(SAMPLE.madeOn));

/** Every statement here describes what the product does today. Change one and the other has to change too. */
export default function LandingPage() {
  for (const font of FONTS) preload(`/fonts/${font}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });

  return (
    <div className={styles.page}>
      <OpenAppIfSignedIn />
      <header className={styles.top}>
        <Wordmark href="/" label="Redline home" />
        <nav aria-label="Site">
          <a href="#how">How it works</a>
          <SignInLink />
        </nav>
      </header>

      <main id="main" tabIndex={-1}>
        <section className={styles.desk} aria-labelledby="hero-title">
          <div className={styles.pitch}>
            <h1 id="hero-title">See what in your contract could cost you, and the sentence that says&nbsp;so.</h1>
            <p className={styles.lede}>Upload a freelance contract as a PDF or Word file, or paste the text. Redline flags what could cost you money, work or future income, worst first, with the exact sentence behind each flag.</p>
            <div className={styles.act}>
              <CheckContractButton />
              <span className={styles.free}>Free</span>
            </div>
            <p className={styles.privacy}>Your file stays in your browser. Its text goes to an AI provider for analysis. Redline stores nothing from it unless you save it.</p>
          </div>

          <figure className={styles.sample} aria-labelledby="sample-caption">
            <figcaption id="sample-caption">Sample: a contract we invented, with the real flags Redline gave it.</figcaption>
            <SampleSheet sample={SAMPLE} />
          </figure>
        </section>

        <section className={styles.paper} id="how" aria-labelledby="ranked-title">
          <div className={styles.inner}>
            <h2 id="ranked-title">The same contract, worst first</h2>
            <p className={styles.sectionLede}>Redline gave this list when we ran the sample on {MADE_ON}. We haven&rsquo;t edited it. Each flag says what its sentence does, and can add what the sentence leaves out or when it matters more. The sentence itself is underneath, word for word, so you can check the flag against it.</p>
            <SampleFlags sample={SAMPLE} />
            <p className={styles.noteAfter}>This is only part of the result. You also get a summary in everyday words, and you can ask questions about your contract. Summary points and answers come with their sentences too. If Redline can&rsquo;t find the sentence in your contract, it leaves out the claim that goes with it.</p>
            <p className={styles.noteAfter}>Suggested wording may not suit your job, so read it closely before you send it to a client. If you want to come back to a contract and its result, you can save them to your library.</p>
          </div>
        </section>

        <section className={styles.paper} aria-labelledby="checks-title">
          <div className={styles.inner}>
            <h2 id="checks-title">What Redline checks</h2>
            <div className={styles.listSheet}>
              <div className={styles.checkRow} data-severity="High">
                <p className={styles.mark}>High</p>
                <div>
                  <h3>Unlimited liability</h3>
                  <p>No cap on what you might have to pay.<InSample checkId="unlimited-liability" /></p>
                </div>
              </div>
              <div className={styles.checkRow} data-severity="High">
                <p className={styles.mark}>High</p>
                <div>
                  <h3>Losing earlier work</h3>
                  <p>The client taking ownership of things you made before the job.<InSample checkId="losing-earlier-work" /></p>
                </div>
              </div>
              <p className={styles.checkFixed}>Redline looks for these two in every contract, and you can&rsquo;t switch them off.</p>
              <div className={styles.checkRow}>
                <div>
                  <h3>Your red lines</h3>
                  <p>You start with a ready-made list, covering slow payment, non-competes, being dropped without pay and more. Add, change or remove any of it in your own words. A red line can only catch what is written: a contract with no payment date can&rsquo;t be flagged for a late one.</p>
                </div>
              </div>
              <div className={styles.checkRow}>
                <div>
                  <h3>When nothing serious turns up</h3>
                  <p className={styles.verdict}>&ldquo;We found no serious risks in what we checked.&rdquo;</p>
                  <p>You&rsquo;ll see that with the list of checks. The contract could still have a risk that Redline missed.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.paper} aria-labelledby="limits-title">
          <div className={styles.inner}>
            <h2 id="limits-title">What Redline doesn&rsquo;t do</h2>
            <ul className={styles.limits}>
              <li>It doesn&rsquo;t tell you whether to sign.</li>
              <li>It isn&rsquo;t legal advice, and it doesn&rsquo;t replace a lawyer.</li>
              <li>It doesn&rsquo;t get everything right. In testing it sometimes missed a risky clause, misread a sentence or ranked a mild clause as High, so read your contract yourself too.</li>
              <li>It can&rsquo;t read scanned or photographed pages. Use a PDF with real text, a Word file or pasted text, in English and up to about 20 pages.</li>
              <li>It&rsquo;s built for freelance agreements.</li>
            </ul>
          </div>
        </section>

        <section className={styles.close} aria-labelledby="close-title">
          <h2 id="close-title">Got a contract waiting for your signature?</h2>
          <div className={styles.act}>
            <CheckContractButton />
            <span className={styles.free}>Free</span>
          </div>
          <p className={styles.account}>You need an account to check a contract. <Link href="/sign-up">Create an account</Link> or <Link href="/sign-in">sign in</Link>.</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function InSample({ checkId }: { checkId: string }) {
  const clause = clauseFlaggedBy(SAMPLE, checkId);
  return clause && ` In the sample, this flagged clause ${clause}.`;
}
