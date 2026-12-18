"use client";

import Link from "next/link";
import { useState } from "react";
import { EnterApp } from "../enter-app.tsx";
import {
  AuthScreen,
  EmailField,
  PasswordField,
  Problem,
  ResendConfirmation,
  ResultTitle,
  SubmitButton,
  confirmationReturnUrl,
  useAuthForm,
} from "../parts.tsx";
import type { AccountWithSupabase } from "../parts.tsx";
import styles from "../auth.module.css";

export function SignUp() {
  return (
    <AuthScreen title="Create an account">
      {(account) => (account.status === "signed-in" ? <EnterApp /> : <SignUpForm account={account} />)}
    </AuthScreen>
  );
}

function SignUpForm({ account: { supabase } }: { account: AccountWithSupabase }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, problem, fieldErrors, formProps } = useAuthForm(
    async ({ email, password }) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: confirmationReturnUrl() },
      });
      // With a session there is nothing to confirm, and EnterApp takes over.
      if (!error && !data.session) setSentTo(email);
      return error;
    },
    { newPassword: true },
  );

  if (sentTo) {
    return (
      <>
        <ResultTitle>Check your email</ResultTitle>
        <p>
          If <span className={styles.address}>{sentTo}</span> can be used for a new account, we&apos;ve sent it a link. Open
          the link to finish signing up.
        </p>
        <p className="quiet-text">Nothing there? Look in your spam folder. If you already have an account, you won&apos;t get a link, so sign in instead.</p>
        <ResendConfirmation supabase={supabase} email={sentTo} />
        <div className={styles.links}>
          <p><Link href="/sign-in">Sign in</Link></p>
          <p><button type="button" className="link-button" onClick={() => setSentTo(null)}>Use a different email</button></p>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="screen-title">Create an account</h1>
      {problem && <Problem><p>{problem.message}</p></Problem>}
      <form className={styles.stack} {...formProps}>
        <EmailField error={fieldErrors.email} />
        <PasswordField isNew error={fieldErrors.password} />
        <SubmitButton busy={busy} busyLabel="Creating your account…">Create account</SubmitButton>
      </form>
      <div className={styles.links}>
        <p>Already have an account? <Link href="/sign-in">Sign in</Link></p>
        <p>The <Link href="/privacy">privacy policy</Link> says what happens to your contracts, and the <Link href="/terms">terms</Link> say what Redline can get wrong.</p>
      </div>
    </>
  );
}
