"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode, RefObject } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FIXED_CHECKS } from "../../../lib/analysis/red-lines.ts";
import type { Severity } from "../../../lib/analysis/red-lines.ts";
import {
  addRedLine, editRedLine, explainRedLineError, loadRedLines, MAX_RED_LINE_LENGTH, MAX_RED_LINES,
  problemWith, putBackRedLine, reasonOf, removeRedLine, STARTER_LIST, tidyRedLine, worstFirst,
} from "../../../lib/red-line-list.ts";
import type { SavedRedLine } from "../../../lib/red-line-list.ts";
import { useAccount } from "../../components/account-provider.tsx";
import styles from "./red-lines.module.css";

/** Why each fixed check can't be removed. */
const FIXED_REASONS: Record<string, string> = {
  "unlimited-liability": "One mistake on a small job could cost you far more than you were paid for it.",
  "losing-earlier-work": "You might not be able to use your own tools or designs again.",
};

const LATE_PAYMENT_RULE = "Ranked High if you only get paid once the client has been paid.";

export function RedLinesScreen() {
  const account = useAccount();
  return (
    <div className={styles.screen}>
      <div className={styles.intro}>
        <h1 className="screen-title">My red lines</h1>
        <p>A red line is something you don&rsquo;t want to agree to. Redline looks for each one in every contract you check from now on. Results you already have don&rsquo;t change.</p>
        <p>High means the harm is hard to undo. Medium means it could cost you money or work, but you can recover. Low means it depends on your situation.</p>
        <p className="notice">A red line can only catch what&rsquo;s written in the contract. For example, if you want a late fee and the contract never mentions one, Redline has no sentence to flag.</p>
      </div>
      <FixedChecks />
      {/* A different person signing in starts from nothing. */}
      {account.status === "signed-in" ? <YourList key={account.userId} supabase={account.supabase} userId={account.userId} /> : <StarterList />}
    </div>
  );
}

function FixedChecks() {
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id}>Always checked</h2>
      <p>You can&rsquo;t change or remove these two. Either one can cost you in a way that&rsquo;s hard to undo, so Redline looks for both in every contract.</p>
      <ul className={styles.list}>
        {FIXED_CHECKS.map(({ id, text, severity }) => (
          <Row key={id} severity={severity}>
            <div className={styles.words}>
              <p>{text}</p>
              <p className="quiet-text">{FIXED_REASONS[id]}</p>
            </div>
            <p className={styles.always}>Always on</p>
          </Row>
        ))}
      </ul>
    </section>
  );
}

/** For a copy of Redline with nowhere to save a list. */
function StarterList() {
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id}>Starter red lines</h2>
      <p className="notice">You need an account to change or save red lines, and this copy of Redline has no account service connected. Every contract you check here uses this starter list.</p>
      <ul className={styles.list}>
        {worstFirst(STARTER_LIST).map((line) => (
          <Row key={line.id} severity={line.severity}><Words line={line} /></Row>
        ))}
      </ul>
    </section>
  );
}

type Loaded = { state: "loading" } | { state: "failed"; signedOut: boolean; offline: boolean } | { state: "ready"; list: SavedRedLine[] };
type Trouble = { message: string; signedOut: boolean };
/** What is being saved, so that only one change runs at a time and its own button says so. */
type Busy = "add" | "undo" | `edit ${string}` | `remove ${string}` | null;

function YourList({ supabase, userId }: { supabase: SupabaseClient; userId: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<Busy>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [removed, setRemoved] = useState<SavedRedLine | null>(null);
  const [trouble, setTrouble] = useState<(Trouble & { at: Busy }) | null>(null);
  const [said, setSaid] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    let current = true;
    loadRedLines(supabase, userId).then(
      (list) => current && setLoaded({ state: "ready", list }),
      (error) => current && setLoaded({ state: "failed", signedOut: reasonOf(error) === "signed-out", offline: reasonOf(error) === "offline" }),
    );
    return () => { current = false; };
  }, [supabase, userId, attempt]);
  // The row that held the keyboard's place is gone, and this is the way back.
  useEffect(() => {
    if (removed) undoButton.current?.focus();
  }, [removed]);

  /** Runs one change, then reads the list again so that what's shown is what was saved. */
  async function save(what: Exclude<Busy, null>, change: () => Promise<unknown>, done: string): Promise<boolean> {
    if (busy) return false;
    setBusy(what);
    setTrouble(null);
    setSaid("");
    try {
      await change();
    } catch (error) {
      setTrouble({ at: what, message: explainRedLineError(error), signedOut: reasonOf(error) === "signed-out" });
      // It went in another tab, so the list here is out of date.
      if (reasonOf(error) === "gone") await refresh();
      setBusy(null);
      return false;
    }
    await refresh();
    setSaid(done);
    setBusy(null);
    return true;
  }

  async function refresh() {
    try {
      setLoaded({ state: "ready", list: await loadRedLines(supabase, userId) });
    } catch (error) {
      setLoaded({ state: "failed", signedOut: reasonOf(error) === "signed-out", offline: reasonOf(error) === "offline" });
    }
  }

  async function remove(line: SavedRedLine) {
    if (await save(`remove ${line.id}`, () => removeRedLine(supabase, line.id), "")) setRemoved(line);
  }

  async function undo() {
    if (!removed || !(await save("undo", () => putBackRedLine(supabase, removed), `Put back “${removed.text}”.`))) return;
    setRemoved(null);
    heading.current?.focus();
  }

  async function edit(line: SavedRedLine, text: string) {
    if (await save(`edit ${line.id}`, () => editRedLine(supabase, line.id, text), `Saved “${text}”.`)) stopEditing(line.id);
  }

  function stopEditing(lineId: string) {
    setEditing(null);
    // Back to the button that opened it, once the row has been drawn again.
    requestAnimationFrame(() => document.getElementById(`${id}-edit-${lineId}`)?.focus());
  }

  const problem = trouble && <Problem trouble={trouble} supabase={supabase} />;
  const list = loaded.state === "ready" ? worstFirst(loaded.list) : [];
  const orphaned = trouble && trouble.at !== "add" && trouble.at !== "undo" && !list.some((line) => trouble.at?.endsWith(line.id));

  return (
    <section className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={styles.head}>
        <h2 ref={heading} id={`${id}-title`} tabIndex={-1}>Your red lines</h2>
        {loaded.state === "ready" && <p className="quiet-text">{list.length} of {MAX_RED_LINES}</p>}
      </div>

      {loaded.state === "loading" && <p role="status" className="sheet">Loading your red lines…</p>}

      {loaded.state === "failed" && (
        <div role="alert" className="notice">
          <p>{failedToLoad(loaded)}</p>
          {loaded.signedOut ? <SignInAgain supabase={supabase} /> : (
            <button type="button" className="button button-secondary" onClick={() => { setLoaded({ state: "loading" }); setAttempt(attempt + 1); }}>
              Try again
            </button>
          )}
        </div>
      )}

      {loaded.state === "ready" && (
        <>
          <AddForm
            full={list.length >= MAX_RED_LINES}
            saving={busy === "add"}
            problem={trouble?.at === "add" ? problem : null}
            onAdd={(text) => save("add", () => addRedLine(supabase, text), `Added “${text}”. It counts as Medium.`)}
          />
          {/* Always here, because screen readers announce a change inside it. */}
          <p role="status" className={styles.said}>{said}</p>
          {removed && (
            <div className={`notice ${styles.removed}`}>
              <p role="status">Removed &ldquo;{removed.text}&rdquo;.</p>
              <button ref={undoButton} type="button" className="button button-secondary" aria-disabled={busy === "undo"} onClick={undo}>
                {busy === "undo" ? "Putting it back…" : "Undo"}
              </button>
              {trouble?.at === "undo" && problem}
            </div>
          )}
          {orphaned && problem}
          {list.length === 0 ? (
            <p className="sheet">You have no red lines. Redline still runs the two checks above and flags anything else it finds that could cost you. Add a red line when there&rsquo;s something else you won&rsquo;t agree to.</p>
          ) : (
            <ul className={styles.list}>
              {list.map((line) => (
                <Row key={line.id} severity={line.severity}>
                  {editing === line.id ? (
                    <EditForm
                      line={line}
                      saving={busy === `edit ${line.id}`}
                      problem={trouble?.at === `edit ${line.id}` ? problem : null}
                      onSave={(text) => edit(line, text)}
                      onCancel={() => { setTrouble(null); stopEditing(line.id); }}
                    />
                  ) : (
                    <>
                      <Words line={line} />
                      <div className={styles.actions}>
                        <button id={`${id}-edit-${line.id}`} type="button" className="link-button" aria-label={`Edit “${line.text}”`} onClick={() => { setTrouble(null); setEditing(line.id); }}>
                          Edit
                        </button>
                        <button type="button" className="link-button" aria-label={`Remove “${line.text}”`} aria-disabled={busy === `remove ${line.id}`} onClick={() => remove(line)}>
                          {busy === `remove ${line.id}` ? "Removing…" : "Remove"}
                        </button>
                      </div>
                      {trouble?.at === `remove ${line.id}` && <div className={styles.rowProblem}>{problem}</div>}
                    </>
                  )}
                </Row>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function failedToLoad({ signedOut, offline }: { signedOut: boolean; offline: boolean }): string {
  if (signedOut) return "You’ve been signed out. Sign in again to see your red lines.";
  if (offline) return "Redline couldn’t connect, so it can’t show your red lines. Check your internet connection, then try again.";
  return "Redline couldn’t load your red lines. Nothing on your list has changed. Wait a minute, then try again.";
}

type FormProps = { saving: boolean; problem: ReactNode };

function AddForm({ full, saving, problem, onAdd }: FormProps & { full: boolean; onAdd: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [fault, setFault] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const wrong = problemWith(text);
    setFault(wrong);
    if (!wrong && await onAdd(tidyRedLine(text))) setText("");
    else field.current?.focus();
  }

  if (full) {
    return <p className="notice">You have {MAX_RED_LINES} red lines, which is the most Redline allows. To add another, remove one first.</p>;
  }
  return (
    <form className={`sheet ${styles.form}`} onSubmit={submit} noValidate>
      <RedLineField
        ref={field}
        id={id}
        label="Add a red line"
        help="Describe one kind of clause in your own words, such as “The client can ask for changes without paying extra”. Red lines you write count as Medium."
        text={text}
        fault={fault}
        saving={saving}
        onChange={setText}
      />
      {problem}
      <button type="submit" className="button" aria-disabled={saving}>{saving ? "Adding…" : "Add red line"}</button>
    </form>
  );
}

function EditForm({ line, saving, problem, onSave, onCancel }: FormProps & { line: SavedRedLine; onSave: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(line.text);
  const [fault, setFault] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => {
    field.current?.focus();
    field.current?.setSelectionRange(line.text.length, line.text.length);
  }, [line.text]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const wrong = problemWith(text);
    setFault(wrong);
    if (wrong) field.current?.focus();
    else if (tidyRedLine(text) === line.text) onCancel();
    else onSave(tidyRedLine(text));
  }

  return (
    <form className={`${styles.form} ${styles.editing}`} onSubmit={submit} onKeyDown={(event) => event.key === "Escape" && !saving && onCancel()} noValidate>
      <RedLineField ref={field} id={id} label="Edit this red line" help={editingHelp(line)} text={text} fault={fault} saving={saving} onChange={setText} />
      {problem}
      <div className={styles.formActions}>
        <button type="submit" className="button button-secondary" aria-disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        <button type="button" className="link-button" onClick={() => !saving && onCancel()}>Cancel</button>
      </div>
    </form>
  );
}

/** What changing the words costs, said before it happens. */
function editingHelp({ starterKey, severity }: SavedRedLine): string | null {
  if (starterKey === null) return null;
  if (starterKey === "late-payment") return "If you change the words, this becomes a red line of your own. It always counts as Medium then, even if you only get paid once the client has been paid.";
  return `If you change the words, this becomes a red line of your own${severity === "Medium" ? "." : ` and counts as Medium instead of ${severity}.`}`;
}

type FieldProps = {
  ref: RefObject<HTMLTextAreaElement | null>;
  id: string;
  label: string;
  help: string | null;
  text: string;
  fault: string | null;
  saving: boolean;
  onChange: (text: string) => void;
};

function RedLineField({ ref, id, label, help, text, fault, saving, onChange }: FieldProps) {
  const left = MAX_RED_LINE_LENGTH - tidyRedLine(text).length;
  const describedBy = [fault && `${id}-fault`, help && `${id}-help`, `${id}-left`].filter(Boolean).join(" ");
  // A red line is a single line, so Enter sends it as it would from any one-line field.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {help && <p id={`${id}-help`} className="quiet-text">{help}</p>}
      <textarea
        ref={ref}
        id={id}
        rows={2}
        value={text}
        readOnly={saving}
        aria-invalid={Boolean(fault) || left < 0}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <p id={`${id}-left`} className="quiet-text">{left < 0 ? `${-left} ${left === -1 ? "character" : "characters"} too long` : `${left} characters left`}</p>
      {fault && <p id={`${id}-fault`} role="alert" className="field-error">{fault}</p>}
    </div>
  );
}

function Row({ severity, children }: { severity: Severity; children: ReactNode }) {
  return (
    <li className={styles.row} data-severity={severity}>
      <span className={styles.severity}>{severity}</span>
      <div className={styles.body}>{children}</div>
    </li>
  );
}

function Words({ line: { starterKey, text } }: { line: SavedRedLine }) {
  return (
    <div className={styles.words}>
      <p>{text}</p>
      {starterKey === "late-payment" && <p className="quiet-text">{LATE_PAYMENT_RULE}</p>}
    </div>
  );
}

function Problem({ trouble, supabase }: { trouble: Trouble; supabase: SupabaseClient }) {
  return (
    <div role="alert" className="notice">
      <p>{trouble.message}</p>
      {trouble.signedOut && <SignInAgain supabase={supabase} />}
    </div>
  );
}

function SignInAgain({ supabase }: { supabase: SupabaseClient }) {
  return (
    <button type="button" className="button button-secondary" onClick={() => void supabase.auth.signOut({ scope: "local" })}>
      Sign in again
    </button>
  );
}
