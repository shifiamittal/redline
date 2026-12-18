"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthScreen, PasswordField, Problem, ResultTitle, SubmitButton, useAuthForm } from "../parts.tsx";
import type { AccountWithSupabase } from "../parts.tsx";
import styles from "../auth.module.css";

export function ResetPassword() {
  return (
    <AuthScreen title="Choose a new password">
      {(account) =>
        // The link in the email signs the person in, so no session means no working link.
        account.status === "signed-in" && !account.linkProblem ? (
          <NewPasswordForm account={account} />
        ) : (
          <>
            <h1 className="screen-title">You need a new link</h1>
            <p>{account.linkProblem?.message ?? "To choose a new password, open the link in the email we send you."}</p>
            <Link className="button" href="/forgot-password">Get a new link</Link>
          </>
        )
      }
    </AuthScreen>
  );
}

function NewPasswordForm({ account }: { account: Extract<AccountWithSupabase, { status: "signed-in" }> }) {
  const [done, setDone] = useState(false);
  const { busy, problem, fieldErrors, formProps } = useAuthForm(
    async ({ password }) => {
      const { error } = await account.supabase.auth.updateUser({ password });
      if (!error) setDone(true);
      return error;
    },
    { newPassword: true },
  );

  if (done) {
    return (
      <>
        <ResultTitle>Your password is changed</ResultTitle>
        <p>You&apos;re signed in. Use the new password next time.</p>
        <Link className="button" href="/app">Open Redline</Link>
      </>
    );
  }

  return (
    <>
      <h1 className="screen-title">Choose a new password</h1>
      {account.email && <p>For <span className={styles.address}>{account.email}</span></p>}
      {problem && (
        <Problem>
          <p>{problem.message}</p>
          {problem.kind === "needs-new-link" && <Link href="/forgot-password">Get a new link</Link>}
        </Problem>
      )}
      <form className={styles.stack} {...formProps}>
        <PasswordField label="New password" isNew error={fieldErrors.password} />
        <SubmitButton busy={busy} busyLabel="Saving…">Save password</SubmitButton>
      </form>
    </>
  );
}
