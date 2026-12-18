"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { requestAnswer } from "../../lib/analysis/request-answer.ts";
import { MAX_QUESTION_LENGTH, QUESTION_TOO_LONG } from "../../lib/analysis/types.ts";
import type { Answer } from "../../lib/analysis/types.ts";
import { getAccessToken, useAccount } from "./account-provider.tsx";
import { SignInAgain } from "./sign-in-again.tsx";
import styles from "./question-box.module.css";

type Asked = { id: number; question: string; answer: Answer };
type Problem = { message: string; aboutQuestion?: boolean; signedOut?: boolean };

const UNBACKED = "Redline couldn’t back an answer with an exact sentence from your contract, so it isn’t showing you one. Your contract may still answer this. Look for it yourself, or ask in different words.";
const REST_NOT_ANSWERED = "The document does not answer the rest of your question.";
const NOT_OURS = "Redline didn’t write that sentence. It’s part of your contract. What Redline itself found is above the question box.";

/**
 * Questions about one document, answered only from its text. Answers are kept
 * while this stays on the page and nowhere else. Give it a `key` if the document
 * can change, so that no answer is shown beside a document it isn't about.
 */
export function QuestionBox({ text }: { text: string }) {
  const account = useAccount();
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<Asked[]>([]);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const inFlight = useRef<AbortController>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const waited = useSecondsWhile(asking);
  const actions = useRef<HTMLDivElement>(null);
  const newest = useRef<HTMLLIElement>(null);
  const id = useId();

  useEffect(() => () => inFlight.current?.abort(), []);
  // On a phone the answer can land below the screen. Someone who has scrolled away to read is left where they are.
  useEffect(() => {
    const box = actions.current?.getBoundingClientRect();
    if (box && box.bottom > 0 && box.top < window.innerHeight) newest.current?.scrollIntoView({ block: "nearest" });
  }, [asked]);

  function refuse(message: string) {
    setProblem({ message, aboutQuestion: true });
    field.current?.focus();
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (asking) return;
    if (!question.trim()) return refuse("Type a question first.");
    if (question.length > MAX_QUESTION_LENGTH) return refuse(QUESTION_TOO_LONG);

    const controller = new AbortController();
    inFlight.current = controller;
    setProblem(null);
    setAsking(true);
    try {
      const token = await getAccessToken(account);
      controller.signal.throwIfAborted();
      const reply = await requestAnswer({ text, question }, { token, signal: controller.signal });
      if (reply.ok) {
        setAsked((earlier) => [{ id: earlier.length, question: question.trim(), answer: reply.answer }, ...earlier]);
        setQuestion("");
      } else {
        setProblem(reply);
      }
    } catch {
      if (controller.signal.aborted) return;
      setProblem({ message: "Something went wrong, so your question hasn't been answered. Ask again." });
    }
    // "Stop" is about to go, and would take the keyboard's place on the page with it.
    if (document.activeElement === stopButton.current) field.current?.focus();
    setAsking(false);
  }

  function stop() {
    inFlight.current?.abort();
    setAsking(false);
    setProblem({ message: "You stopped this question, so it hasn't been answered. It may already have reached the AI provider, along with your contract's text." });
    field.current?.focus();
  }

  return (
    <section className={styles.box} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Ask about your contract</h2>
      <form className={styles.form} onSubmit={ask} noValidate>
        <p id={`${id}-help`}>Redline answers only from your contract, and shows the sentences behind each answer. It can&rsquo;t tell you whether to sign, or what the law says.</p>
        <div className={styles.field}>
          <label htmlFor={`${id}-question`}>Your question</label>
          <textarea
            ref={field}
            id={`${id}-question`}
            rows={2}
            value={question}
            readOnly={asking}
            aria-invalid={problem?.aboutQuestion}
            aria-describedby={problem ? `${id}-problem ${id}-help` : `${id}-help`}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </div>
        {problem && (
          <div id={`${id}-problem`} role="alert" className="notice">
            <p>{problem.message}</p>
            {problem.signedOut && account.status === "signed-in" && (
              <>
                <p>Signing in again clears the questions and answers on this page. Copy any you want to keep first.</p>
                <SignInAgain supabase={account.supabase} />
              </>
            )}
          </div>
        )}
        <p className="quiet-text">When you press &ldquo;Ask&rdquo;, Redline sends your question and your contract&rsquo;s text to the AI provider. Each question is answered by itself, without the ones before it.</p>
        <div ref={actions} className={styles.actions}>
          <button type="submit" className="button" aria-disabled={asking}>Ask</button>
          {asking && <button ref={stopButton} type="button" className="button button-secondary" onClick={stop}>Stop</button>}
          {/* Always here, because screen readers announce a change inside it. Once an answer is on the screen it's only spoken. */}
          <p role="status" className={asking ? undefined : styles.spoken}>
            {asking ? waitingMessage(waited) : !problem && asked[0] && announce(asked[0].answer)}
          </p>
        </div>
      </form>
      {asked.length > 0 && (
        <ol className={styles.asked} aria-label="Your questions, newest first">
          {asked.map(({ id, question, answer }, index) => <li key={id} ref={index === 0 ? newest : undefined}><AnswerTo question={question} answer={answer} /></li>)}
        </ol>
      )}
    </section>
  );
}

/** One question and what Redline can say to it. Each claim has its own sentences beside it. */
export function AnswerTo({ question, answer }: { question: string; answer: Answer }) {
  return (
    <>
      <h3 className={styles.question}>{question}</h3>
      {answer.outcome === "answered" ? (
        <>
          {answer.claims.map(({ claim, sources }, index) => (
            <div key={index} className={styles.claim}>
              <p>{claim}</p>
              <div className={styles.sources}>
                {sources.map((source, index) => <blockquote key={index}>{source.text}</blockquote>)}
              </div>
            </div>
          ))}
          {namesRedline(answer) && <p className="notice">{NOT_OURS}</p>}
          {answer.partial && <p>{REST_NOT_ANSWERED}</p>}
        </>
      ) : (
        <p>{answer.outcome === "not-answered" ? "The document does not answer this." : UNBACKED}</p>
      )}
    </>
  );
}

/** Whether a sentence shown names Redline, as one does that claims Redline has approved the contract. */
function namesRedline(answer: Extract<Answer, { outcome: "answered" }>): boolean {
  return answer.claims.some(({ sources }) => sources.some(({ text }) => /\b(?:Redline|REDLINE)\b/.test(text)));
}

function useSecondsWhile(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const started = performance.now();
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - started) / 1000)), 1000);
    return () => {
      clearInterval(timer);
      setSeconds(0);
    };
  }, [running]);
  return seconds;
}

function waitingMessage(seconds: number): string {
  return seconds < 30 ? "Looking for an answer in your contract…" : "Still looking. If there’s no answer after 4 minutes, Redline stops and tells you.";
}

/** For someone who can't see the answer appear below the box. */
function announce(answer: Answer): string {
  if (answer.outcome === "not-answered") return "The document does not answer this.";
  if (answer.outcome === "unbacked") return UNBACKED;
  return [...answer.claims.map(({ claim }) => claim), namesRedline(answer) ? NOT_OURS : "", answer.partial ? REST_NOT_ANSWERED : "", "The sentences behind this are below the question box."].filter(Boolean).join(" ");
}
