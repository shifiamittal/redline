"use client";

import { useState } from "react";
import type { LinkOffer } from "../../lib/email-link.ts";
import { explainLinkError } from "../../lib/auth-messages.ts";
import type { AuthProblem } from "../../lib/auth-messages.ts";
import AuthLayout from "../(auth)/layout.tsx";
import { Problem, ResultTitle } from "../(auth)/parts.tsx";
import type { AccountWithSupabase } from "../(auth)/parts.tsx";
import styles from "../(auth)/auth.module.css";

/**
 * Asks before a link signs anyone in. Without it, someone could send a link to
 * their own account and then read whatever was saved there.
 */
export function ConfirmLink({ offer: { email, tokens }, account, onClose }: { offer: LinkOffer; account: AccountWithSupabase; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AuthProblem | null>(null);

  async function accept() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const { error } = await account.supabase.auth.setSession(tokens);
    if (!error) return onClose();
    setProblem(explainLinkError(error));
    setBusy(false);
  }

  return (
    <AuthLayout>
      <div className={styles.stack}>
        <ResultTitle>Sign in to this account?</ResultTitle>
        <p>The link you opened is for {email ? <span className={styles.address}>{email}</span> : "an account with no email address"}.</p>
        {account.status === "signed-in" && account.email && account.email !== email && (
          <p>You&apos;re signed in as <span className={styles.address}>{account.email}</span> now. If you continue, you&apos;ll switch accounts.</p>
        )}
        <p>Only continue if the account is yours. Its owner can read any contract you save there.</p>
        {problem && <Problem><p>{problem.message}</p></Problem>}
        <button type="button" className="button" aria-disabled={busy} onClick={accept}>{busy ? "Signing you in…" : "Sign in to this account"}</button>
        <button type="button" className="button button-secondary" aria-disabled={busy} onClick={() => !busy && onClose()}>Don&apos;t use this link</button>
      </div>
    </AuthLayout>
  );
}
