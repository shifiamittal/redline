"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Account } from "../components/account-provider.tsx";
import { useAccount } from "../components/account-provider.tsx";
import { explainAuthError } from "../../lib/auth-messages.ts";
import type { AuthProblem } from "../../lib/auth-messages.ts";
import styles from "./auth.module.css";

export type AccountWithSupabase = Extract<Account, { supabase: SupabaseClient }>;

export const MIN_PASSWORD_LENGTH = 8;

/**
 * Shows a sign-in screen only when accounts work. The form is never in the
 * server's HTML, so a password can't be submitted before the page is ready.
 */
export function AuthScreen({
  title,
  children,
}: {
  title: string;
  children: (account: AccountWithSupabase) => ReactNode;
}) {
  const account = useAccount();

  if (account.status === "local" || account.status === "unavailable") {
    return (
      <div className={styles.stack}>
        <h1 className="screen-title">Accounts aren&apos;t set up here</h1>
        {account.status === "local" ? (
          <>
            <p>This copy of Redline has no account service connected, so you can&apos;t sign up or sign in. You can use it without an account.</p>
            <a className="button" href="/app">Open Redline</a>
          </>
        ) : (
          <p>Sign-up and sign-in don&apos;t work on this site yet, so you can&apos;t check a contract here.</p>
        )}
      </div>
    );
  }

  if (account.status === "loading") {
    return (
      <div className={styles.stack}>
        <h1 className="screen-title">{title}</h1>
        <p role="status">Checking whether you&apos;re signed in…</p>
        <noscript>
          <p>Redline needs JavaScript. Turn it on in your browser, then reload this page.</p>
        </noscript>
      </div>
    );
  }

  return <div className={styles.stack}>{children(account)}</div>;
}

/** The title of a screen that replaces a form, focused so it is read out. */
export function ResultTitle({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return <h1 ref={heading} tabIndex={-1} className={`screen-title ${styles.result}`}>{children}</h1>;
}

export function Problem({ children }: { children: ReactNode }) {
  return <div role="alert" className="notice">{children}</div>;
}

export function EmailField({ error }: { error?: string | undefined }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>Email</label>
      <input
        id={id}
        name="email"
        type="email"
        autoComplete="email"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

export function PasswordField({
  label = "Password",
  isNew = false,
  error,
}: {
  label?: string;
  isNew?: boolean;
  error?: string | undefined;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = [error && `${id}-error`, isNew && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {isNew && <p id={`${id}-hint`} className="quiet-text">At least {MIN_PASSWORD_LENGTH} characters.</p>}
      <div className={styles.passwordRow}>
        <input
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
        />
        <button
          type="button"
          className="button button-secondary"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

type FieldErrors = { email?: string; password?: string };

/**
 * Runs one request to Supabase at a time, checking the fields first. `send`
 * returns Supabase's error, or null when it worked.
 */
export function useAuthForm(
  send: (values: { email: string; password: string }) => Promise<unknown>,
  { newPassword = false }: { newPassword?: boolean } = {},
) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AuthProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [lastEmail, setLastEmail] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const emailInput = form.elements.namedItem("email");
    const passwordInput = form.elements.namedItem("password");
    const errors: FieldErrors = {};
    let email = "";
    let password = "";

    if (emailInput instanceof HTMLInputElement) {
      email = emailInput.value.trim();
      if (!email) errors.email = "Enter your email address.";
      else if (!emailInput.validity.valid) errors.email = "Enter a full email address, like name@example.com.";
    }
    if (passwordInput instanceof HTMLInputElement) {
      password = passwordInput.value;
      if (!password) errors.password = newPassword ? "Choose a password." : "Enter your password.";
      else if (newPassword && password.length < MIN_PASSWORD_LENGTH) {
        errors.password = `That password is too short. Use at least ${MIN_PASSWORD_LENGTH} characters.`;
      }
    }

    setProblem(null);
    setFieldErrors(errors);
    const firstInvalid = errors.email ? emailInput : errors.password ? passwordInput : null;
    if (firstInvalid instanceof HTMLInputElement) {
      firstInvalid.focus();
      return;
    }

    setBusy(true);
    setLastEmail(email);
    try {
      const error = await send({ email, password });
      if (error) setProblem(explainAuthError(error));
    } catch (error) {
      setProblem(explainAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  return { busy, problem, fieldErrors, lastEmail, formProps: { onSubmit, noValidate: true } };
}

export function SubmitButton({ busy, busyLabel, children }: { busy: boolean; busyLabel: string; children: ReactNode }) {
  return <button type="submit" className="button" aria-disabled={busy}>{busy ? busyLabel : children}</button>;
}

export function ResendConfirmation({ supabase, email }: { supabase: SupabaseClient; email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [problem, setProblem] = useState<AuthProblem | null>(null);

  async function resend() {
    if (state === "sending") return;
    setState("sending");
    setProblem(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmationReturnUrl() },
    });
    setState(error ? "idle" : "sent");
    setProblem(error ? explainAuthError(error) : null);
  }

  return (
    <div className={styles.resend}>
      <button type="button" className="button button-secondary" aria-disabled={state === "sending"} onClick={resend}>
        {state === "sending" ? "Sending…" : "Send the link again"}
      </button>
      <p role="status" hidden={state !== "sent" && !problem}>
        {problem ? problem.message : state === "sent" ? "If that email is waiting to be confirmed, a new link is on its way." : ""}
      </p>
    </div>
  );
}

export function confirmationReturnUrl(): string {
  return `${window.location.origin}/sign-in`;
}
