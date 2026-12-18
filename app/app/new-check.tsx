"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { requestAnalysis } from "../../lib/analysis/request-analysis.ts";
import { MAX_DOCUMENT_LENGTH, TOO_LONG } from "../../lib/analysis/types.ts";
import type { Analysis, FreelanceAnswer } from "../../lib/analysis/types.ts";
import { FILE_HELP, NOT_ENGLISH, explainRejection } from "../../lib/document-messages.ts";
import { readDocument } from "../../lib/document-reader.ts";
import type { ReadNote } from "../../lib/document-reader.ts";
import { isClearlyNotEnglish } from "../../lib/language.ts";
import { AnalysisResult } from "../components/analysis-result.tsx";
import { getAccessToken, useAccount } from "../components/account-provider.tsx";
import { ReadingNotes, ResultHead, ScreenTitle } from "../components/result-parts.tsx";
import { SignInAgain } from "../components/sign-in-again.tsx";
import { useLeaveGuard } from "./leave-guard.tsx";
import { SaveToLibrary } from "./save-to-library.tsx";
import styles from "./new-check.module.css";

type ChosenFile = { name: string; text: string; notes: ReadNote[] };
type Draft = { pasted: string; file: ChosenFile | null; freelanceAgreement: FreelanceAnswer | null };
/** `aboutFile` is shown beside the file button, since on a phone the end of the form is out of sight. */
type Problem = { message: string; signedOut?: boolean; aboutFile?: boolean };

type Result = {
  text: string;
  /** Null when the text was pasted. */
  fileName: string | null;
  notes: ReadNote[];
  freelanceAgreement: FreelanceAnswer;
  analysis: Analysis;
};
type Stage =
  | { name: "choosing" }
  | { name: "checking" }
  /** `savedAs` is its name in the library, or null until it's there. */
  | { name: "done"; result: Result; savedAs: string | null };

const EMPTY: Draft = { pasted: "", file: null, freelanceAgreement: null };

const ANSWERS: readonly { answer: FreelanceAnswer; label: string }[] = [
  { answer: "yes", label: "Yes" },
  { answer: "no", label: "No" },
  { answer: "not-sure", label: "I’m not sure" },
];

/**
 * The document being worked on and its unsaved result, kept in this tab's memory
 * so that having to sign in again doesn't lose them. Only the same person gets
 * them back, and a result they agreed to lose is dropped from here too.
 */
let kept: { userId: string; draft: Draft; result: Result | null } | null = null;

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
  const [stage, setStage] = useState<Stage>(() =>
    kept?.userId === userId && kept.result ? { name: "done", result: kept.result, savedAs: null } : { name: "choosing" });
  const latestRead = useRef(0);
  const inFlight = useRef<AbortController>(null);
  const id = useId();

  useEffect(() => {
    kept = { userId, draft, result: stage.name === "done" && stage.savedAs === null ? stage.result : null };
  }, [userId, draft, stage]);
  useEffect(() => () => inFlight.current?.abort(), []);

  function startOver() {
    setDraft(EMPTY);
    setUnderstood(false);
    setProblem(null);
    setStage({ name: "choosing" });
  }
  const askBeforeLeaving = useLeaveGuard(stage.name !== "done" ? null : {
    unsaved: stage.savedAs === null,
    canSave: account.status === "signed-in",
    onDiscard: () => {
      if (kept) kept.result = null;
      setStage({ name: "choosing" });
    },
    onStartOver: startOver,
  });

  async function chooseFile(file: File) {
    const thisRead = ++latestRead.current;
    setProblem(null);
    setReadingFile(true);
    // The earlier file goes, or a rejected one would leave it here to be checked by mistake.
    setDraft((current) => ({ ...current, file: null }));
    const result = await readDocument(file, file.name).catch(() => null);
    if (thisRead !== latestRead.current) return;
    setReadingFile(false);
    if (result?.ok && result.text.length > MAX_DOCUMENT_LENGTH) {
      setProblem({ message: TOO_LONG, aboutFile: true });
    } else if (result?.ok) {
      setDraft((current) => ({ ...current, file: { name: file.name, text: result.text, notes: result.notes } }));
    } else {
      setProblem({ aboutFile: true, message: result ? explainRejection(result) : "Redline couldn't load what it needs to open that file. Check your internet connection and try again. If it still fails, update your browser or paste the text." });
    }
  }

  async function check(event: FormEvent) {
    event.preventDefault();
    if (readingFile) return setProblem({ message: "Redline is still opening your file. Wait a moment, then try again." });
    const text = draft.file?.text ?? draft.pasted;
    const { freelanceAgreement } = draft;
    if (!text.trim()) return setProblem({ message: "Choose a file or paste the text of your contract first." });
    if (text.length > MAX_DOCUMENT_LENGTH) return setProblem({ message: TOO_LONG });
    if (!draft.file && isClearlyNotEnglish(text)) return setProblem({ message: NOT_ENGLISH });
    if (!freelanceAgreement) return setProblem({ message: "Say whether this is a freelance agreement. Choose “I’m not sure” if you can’t tell." });
    if (!understood) return setProblem({ message: "Tick the box to say your contract's text can be sent to an AI provider. Nothing has been sent." });

    const controller = new AbortController();
    inFlight.current = controller;
    setProblem(null);
    setStage({ name: "checking" });
    try {
      const token = await getAccessToken(account);
      controller.signal.throwIfAborted();
      const reply = await requestAnalysis({ text, freelanceAgreement }, { token, signal: controller.signal });
      if (reply.ok) {
        setStage({
          name: "done",
          savedAs: null,
          result: { text, fileName: draft.file?.name ?? null, notes: draft.file?.notes ?? [], freelanceAgreement, analysis: reply.analysis },
        });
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
    const { result, savedAs } = stage;
    return (
      <div className={styles.result}>
        <ResultHead analysis={result.analysis} name={result.fileName ?? "Pasted text"}>
          <button type="button" className="button button-secondary" onClick={() => askBeforeLeaving(startOver)}>
            Check another contract
          </button>
        </ResultHead>
        {account.status === "signed-in" ? (
          <SaveToLibrary
            supabase={account.supabase}
            userId={account.userId}
            document={result}
            savedAs={savedAs}
            onSaved={(name) => setStage({ name: "done", result, savedAs: name })}
          />
        ) : (
          <p className={`notice ${styles.unsaved}`}>This copy of Redline has no accounts, so it can&rsquo;t save results. You lose this one when you leave it, or close or reload this tab. Copy anything you want to keep.</p>
        )}
        <ReadingNotes notes={result.notes} />
        {account.status === "local" && <p className="quiet-text">Checked against the starter red lines, because this copy of Redline has no accounts.</p>}
        {/* The form always comes between two results, so each has a question box of its own. The key makes sure of it. */}
        <AnalysisResult key={result.text} text={result.text} analysis={result.analysis} />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <ScreenTitle>New check</ScreenTitle>
      <form className={`sheet ${styles.form}`} onSubmit={check} noValidate>
        <section className={styles.warning} aria-labelledby={`${id}-warning`}>
          <h2 id={`${id}-warning`}>Before you send a contract</h2>
          <p>When you press &ldquo;Check this contract&rdquo;, Redline sends its text to an AI provider, which summarises it and looks for clauses that could cost you. If you choose a file, the file itself stays on your device.</p>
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
              // No "accept": it would grey out a contract whose name has the wrong ending, with no reason given.
              aria-describedby={`${id}-file-help ${id}-file-state`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Cleared so that choosing the same file again still counts.
                event.target.value = "";
                if (file) void chooseFile(file);
              }}
            />
            <label htmlFor={`${id}-file`} className="button button-secondary">
              {draft.file ? "Choose a different file" : "Choose a file"}
            </label>
            <p id={`${id}-file-state`} role="status" className={styles.fileName}>
              {readingFile ? "Opening your file…" : draft.file?.name}
            </p>
            {draft.file && !readingFile && (
              <button type="button" className="link-button" onClick={() => setDraft({ ...draft, file: null })}>
                Remove
              </button>
            )}
          </div>
          {problem?.aboutFile && <div role="alert" className="notice"><p>{problem.message}</p></div>}
          <p id={`${id}-file-help`} className="quiet-text">{FILE_HELP}</p>
          <div role="status" className={styles.notes}>{draft.file && !readingFile && <ReadingNotes notes={draft.file.notes} />}</div>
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

        <p className="quiet-text">
          {account.status === "local"
            ? <>This copy of Redline has no accounts, so it checks your contract against its <Link href="/app/red-lines">starter red lines</Link>.</>
            : <>Redline will check your contract against <Link href="/app/red-lines">your red lines</Link>.</>}
        </p>

        {problem && !problem.aboutFile && (
          <div role="alert" className="notice">
            <p>{problem.message}</p>
            {problem.signedOut && account.status === "signed-in" && (
              <>
                <p>Your contract will still be here when you come back, as long as you don&rsquo;t close or reload this tab.</p>
                <SignInAgain supabase={account.supabase} />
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
