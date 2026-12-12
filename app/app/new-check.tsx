"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { requestAnalysis } from "../../lib/analysis/request-analysis.ts";
import { MAX_DOCUMENT_LENGTH, TOO_LONG } from "../../lib/analysis/types.ts";
import type { Analysis, FreelanceAnswer } from "../../lib/analysis/types.ts";
import { readPdf } from "../../lib/document-reader.ts";
import type { ReadRejection } from "../../lib/document-reader.ts";
import { AnalysisResult } from "../components/analysis-result.tsx";
import { useAccount } from "../components/account-provider.tsx";
import styles from "./new-check.module.css";

type ChosenFile = { name: string; text: string };
type Draft = { pasted: string; file: ChosenFile | null; freelanceAgreement: FreelanceAnswer | null };
type Problem = { message: string; signedOut?: boolean };

type Stage =
  | { name: "choosing" }
  | { name: "checking" }
  | { name: "done"; text: string; title: string; analysis: Analysis };

const EMPTY: Draft = { pasted: "", file: null, freelanceAgreement: null };

const ANSWERS: readonly { answer: FreelanceAnswer; label: string }[] = [
  { answer: "yes", label: "Yes" },
  { answer: "no", label: "No" },
  { answer: "not-sure", label: "I’m not sure" },
];

/**
 * The document being worked on, kept in this tab's memory so that having to sign
 * in again doesn't lose it. Only the person who chose it gets it back.
 */
let kept: { userId: string; draft: Draft } | null = null;

export function NewCheck() {
  const account = useAccount();
  const userId = account.status === "signed-in" ? account.userId : account.status;
  // A different person signing in starts from nothing.
  return <NewCheckFor key={userId} userId={userId} />;
}

function NewCheckFor({ userId }: { userId: string }) {
  const account = useAccount();
  const [draft, setDraft] = useState<Draft>(() => (kept?.userId === userId ? kept.draft : EMPTY));
  const [understood, setUnderstood] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [stage, setStage] = useState<Stage>({ name: "choosing" });
  const latestRead = useRef(0);
  const inFlight = useRef<AbortController>(null);
  const id = useId();

  useEffect(() => {
    kept = { userId, draft };
  }, [userId, draft]);
  useEffect(() => () => inFlight.current?.abort(), []);

  async function chooseFile(file: File) {
    const thisRead = ++latestRead.current;
    setProblem(null);
    setReadingFile(true);
    const result = await readPdf(file).catch(() => null);
    if (thisRead !== latestRead.current) return;
    setReadingFile(false);
    if (result?.ok && result.text.length > MAX_DOCUMENT_LENGTH) {
      setProblem({ message: TOO_LONG });
    } else if (result?.ok) {
      setDraft((current) => ({ ...current, file: { name: file.name, text: result.text } }));
    } else {
      setProblem({ message: result ? explainRejection(result) : "Redline couldn't load what it needs to open a PDF. Check your internet connection, then try again." });
    }
  }

  async function check(event: FormEvent) {
    event.preventDefault();
    if (readingFile) return setProblem({ message: "Redline is still opening your PDF. Wait a moment, then try again." });
    const text = draft.file?.text ?? draft.pasted;
    const { freelanceAgreement } = draft;
    if (!text.trim()) return setProblem({ message: "Choose a PDF or paste the text of your contract first." });
    if (text.length > MAX_DOCUMENT_LENGTH) return setProblem({ message: TOO_LONG });
    if (!freelanceAgreement) return setProblem({ message: "Say whether this is a freelance agreement. Choose “I’m not sure” if you can’t tell." });
    if (!understood) return setProblem({ message: "Tick the box to say your contract's text can be sent to an AI provider. Nothing has been sent." });

    const controller = new AbortController();
    inFlight.current = controller;
    setProblem(null);
    setStage({ name: "checking" });
    try {
      let token: string | null = null;
      if (account.status === "signed-in") {
        const { data } = await account.supabase.auth.getSession();
        token = data.session?.access_token ?? null;
      }
      controller.signal.throwIfAborted();
      const reply = await requestAnalysis({ text, freelanceAgreement }, { token, signal: controller.signal });
      if (reply.ok) {
        setStage({ name: "done", text, title: draft.file?.name ?? "Pasted text", analysis: reply.analysis });
      } else {
        setProblem({ message: reply.message, signedOut: reply.signedOut });
        setStage({ name: "choosing" });
      }
    } catch {
      if (controller.signal.aborted) return;
      setProblem({ message: "Something went wrong, so your contract hasn't been checked. Try again." });
      setStage({ name: "choosing" });
    }
  }

  if (stage.name === "checking") {
    return (
      <Checking
        onStop={() => {
          inFlight.current?.abort();
          setProblem({ message: "You stopped the check, so your contract hasn't been checked. Its text may already have reached the AI provider." });
          setStage({ name: "choosing" });
        }}
      />
    );
  }

  if (stage.name === "done") {
    return (
      <div className={styles.result}>
        <div className={styles.resultHead}>
          <div>
            <ScreenTitle focused>{resultTitle(stage.analysis)}</ScreenTitle>
            <p className={`quiet-text ${styles.fileName}`}>{stage.title}</p>
          </div>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setDraft(EMPTY);
              setUnderstood(false);
              setStage({ name: "choosing" });
            }}
          >
            Check another contract
          </button>
        </div>
        <AnalysisResult text={stage.text} analysis={stage.analysis} />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <ScreenTitle>New check</ScreenTitle>
      <form className={`sheet ${styles.form}`} onSubmit={check} noValidate>
        <section className={styles.warning} aria-labelledby={`${id}-warning`}>
          <h2 id={`${id}-warning`}>Before you send a contract</h2>
          <p>When you press &ldquo;Check this contract&rdquo;, Redline sends its text to an AI provider, which summarises it and looks for clauses that could cost you. A PDF itself stays on your device.</p>
          <p>Some contracts say you must keep their terms private. If yours does, sending the text may break that promise, so check first.</p>
          <label className={styles.tick}>
            <input type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} />
            <span>I understand, and this contract&rsquo;s text can be sent.</span>
          </label>
        </section>

        <section className={styles.stack} aria-labelledby={`${id}-contract`}>
          <h2 id={`${id}-contract`}>Your contract</h2>
          <div className={styles.fileRow}>
            <input
              id={`${id}-file`}
              className={styles.fileInput}
              type="file"
              accept="application/pdf,.pdf"
              aria-describedby={`${id}-file-state`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Cleared so that choosing the same file again still counts.
                event.target.value = "";
                if (file) void chooseFile(file);
              }}
            />
            <label htmlFor={`${id}-file`} className="button button-secondary">
              {draft.file ? "Choose a different PDF" : "Choose a PDF"}
            </label>
            <p id={`${id}-file-state`} role="status" className={styles.fileName}>
              {readingFile ? "Opening your PDF…" : draft.file?.name}
            </p>
            {draft.file && !readingFile && (
              <button type="button" className="link-button" onClick={() => setDraft({ ...draft, file: null })}>
                Remove
              </button>
            )}
          </div>
          {!draft.file && (
            <div className="field">
              <label htmlFor={`${id}-text`}>Or paste the text</label>
              <textarea
                id={`${id}-text`}
                className={styles.paste}
                rows={9}
                value={draft.pasted}
                onChange={(event) => setDraft({ ...draft, pasted: event.target.value })}
              />
            </div>
          )}
        </section>

        <fieldset className={styles.question} aria-describedby={`${id}-question-help`}>
          <legend>Is this a freelance agreement?</legend>
          <p id={`${id}-question-help`} className="quiet-text">That&rsquo;s a contract for work you do for a client on your own behalf. Redline runs the same checks on any contract, but it&rsquo;s tuned for this kind.</p>
          <div className={styles.answers}>
            {ANSWERS.map(({ answer, label }) => (
              <label key={answer}>
                <input
                  type="radio"
                  name={`${id}-freelance`}
                  required
                  checked={draft.freelanceAgreement === answer}
                  onChange={() => setDraft({ ...draft, freelanceAgreement: answer })}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        {problem && (
          <div role="alert" className="notice">
            <p>{problem.message}</p>
            {problem.signedOut && account.status === "signed-in" && (
              <>
                <p>Your contract will still be here when you come back, as long as you don&rsquo;t close or reload this tab.</p>
                {/* The frame goes to sign-in once this browser's dead session is cleared. */}
                <button type="button" className="button button-secondary" onClick={() => void account.supabase.auth.signOut({ scope: "local" })}>
                  Sign in again
                </button>
              </>
            )}
          </div>
        )}
        <button type="submit" className="button">Check this contract</button>
      </form>
    </div>
  );
}

/**
 * The wait for an answer. Nothing reports how far along the AI provider is, so
 * this says only what is being waited for and for how long.
 */
function Checking({ onStop }: { onStop: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={styles.screen}>
      <ScreenTitle focused>Checking your contract</ScreenTitle>
      <div className={`sheet ${styles.stack}`}>
        <p>Redline sends your contract&rsquo;s text to an AI provider, which summarises it and looks for clauses that could cost you. When the answer comes back, Redline checks that each sentence it quotes is in your contract, word for word.</p>
        <div>
          {/* Starts empty, because screen readers announce a change and not what was there already. */}
          <p role="status">{seconds > 0 && waitingMessage(seconds)}</p>
          <p role="timer" className="quiet-text">{formatWait(seconds)}</p>
        </div>
        <button type="button" className="button button-secondary" onClick={onStop}>Stop</button>
      </div>
    </div>
  );
}

function waitingMessage(seconds: number): string {
  if (seconds < 30) return "Waiting for the AI provider's answer. Keep this page open.";
  return "Still waiting. This is slower than usual. If there's no answer after 4 minutes, Redline stops and tells you.";
}

function formatWait(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const unit = (count: number, name: string) => `${count} ${name}${count === 1 ? "" : "s"}`;
  return `${minutes > 0 ? `${unit(minutes, "minute")} ` : ""}${unit(rest, "second")} so far`;
}

/** Focused when it replaces a form, so a screen reader announces the change. */
function ScreenTitle({ focused = false, children }: { focused?: boolean; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focused) heading.current?.focus();
  }, [focused]);
  return <h1 ref={heading} tabIndex={-1} className={`screen-title ${styles.title}`}>{children}</h1>;
}

function resultTitle({ flags, noSeriousRisks }: Analysis): string {
  if (flags.length === 0) return noSeriousRisks ? "Nothing flagged" : "No flags to show";
  const kind = noSeriousRisks ? "minor flag" : "flag";
  return `${flags.length} ${kind}${flags.length === 1 ? "" : "s"} to read`;
}

function explainRejection(rejection: ReadRejection): string {
  if (rejection.reason === "unreadable") {
    return "Redline couldn't open that file. It may be damaged, locked with a password, or not a PDF. Try another copy, or paste the text.";
  }
  const { pages } = rejection;
  const list = new Intl.ListFormat("en-GB").format(pages.map(String));
  const which = pages.length === 1
    ? `Page ${list} of that PDF is a picture with no text in it, probably a scan.`
    : `Pages ${list} of that PDF are pictures with no text in them, probably scans.`;
  return `${which} Redline doesn't read pictures, because one misread word would make its quotes wrong. Ask your client for a PDF saved straight from their word processor, or paste the text.`;
}
