"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthScreen, EmailField, Problem, ResultTitle, SubmitButton, useAuthForm } from "../parts.tsx";
import type { AccountWithSupabase } from "../parts.tsx";
import styles from "../auth.module.css";

export function ForgotPassword() {
  return <AuthScreen title="Reset your password">{(account) => <ForgotPasswordForm account={account} />}</AuthScreen>;
}

function ForgotPasswordForm({ account: { supabase } }: { account: AccountWithSupabase }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, problem, fieldErrors, formProps } = useAuthForm(async ({ email }) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (!error) setSentTo(email);
    return error;
  });

  if (sentTo) {
    return (
      <>
        <ResultTitle>Check your email</ResultTitle>
        <p>
          If <span className={styles.address}>{sentTo}</span> has an account, we&apos;ve sent it a link. Open the link to choose
          a new password.
        </p>
        <p className="quiet-text">Nothing there? Look in your spam folder, and check the address above for typing mistakes.</p>
        <div className={styles.links}>
          <p><button type="button" className="link-button" onClick={() => setSentTo(null)}>Try again</button></p>
          <p><Link href="/sign-in">Back to sign in</Link></p>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="screen-title">Reset your password</h1>
      <p>Enter the email you signed up with. We&apos;ll send you a link to choose a new password.</p>
      {problem && <Problem><p>{problem.message}</p></Problem>}
      <form className={styles.stack} {...formProps}>
        <EmailField error={fieldErrors.email} />
        <SubmitButton busy={busy} busyLabel="Sending…">Send the link</SubmitButton>
      </form>
      <div className={styles.links}>
        <p><Link href="/sign-in">Back to sign in</Link></p>
      </div>
    </>
  );
}
