"use client";

import Link from "next/link";
import { EnterApp } from "../enter-app.tsx";
import { AuthScreen, EmailField, PasswordField, Problem, ResendConfirmation, SubmitButton, useAuthForm } from "../parts.tsx";
import type { AccountWithSupabase } from "../parts.tsx";
import styles from "../auth.module.css";

export function SignIn() {
  return (
    <AuthScreen title="Sign in">
      {(account) => (account.status === "signed-in" ? <EnterApp /> : <SignInForm account={account} />)}
    </AuthScreen>
  );
}

function SignInForm({ account: { supabase, linkProblem } }: { account: AccountWithSupabase }) {
  const { busy, problem, fieldErrors, lastEmail, formProps } = useAuthForm(
    async (values) => (await supabase.auth.signInWithPassword(values)).error,
  );
  return (
    <>
      <h1 className="screen-title">Sign in</h1>
      {problem ? (
        <Problem>
          <p>{problem.message}</p>
          {problem.kind === "unconfirmed-email" && <ResendConfirmation supabase={supabase} email={lastEmail} />}
        </Problem>
      ) : (
        linkProblem && (
          <Problem>
            <p>
              {linkProblem.message}
              {linkProblem.kind === "bad-link" &&
                " Try signing in. If your email still needs confirming, you can ask for a new link."}
            </p>
          </Problem>
        )
      )}
      <form className={styles.stack} {...formProps}>
        <EmailField error={fieldErrors.email} />
        <PasswordField error={fieldErrors.password} />
        <SubmitButton busy={busy} busyLabel="Signing in…">Sign in</SubmitButton>
      </form>
      <div className={styles.links}>
        <p><Link href="/forgot-password">Forgotten your password?</Link></p>
        <p>New to Redline? <Link href="/sign-up">Create an account</Link></p>
      </div>
    </>
  );
}
