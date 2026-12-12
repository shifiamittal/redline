"use client";

import Link from "next/link";
import { useState } from "react";
import { useAccount } from "../../components/account-provider.tsx";
import styles from "./account.module.css";

export function AccountScreen() {
  const account = useAccount();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <div className={styles.screen}>
      <h1 className="screen-title">Account</h1>
      <div className={`sheet ${styles.details}`}>
        {account.status === "signed-in" ? (
          <>
            <div>
              <p className="quiet-text">Signed in as</p>
              <p className={styles.email}>{account.email ?? "No email on this account"}</p>
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className="button button-secondary"
                aria-disabled={signingOut}
                onClick={() => {
                  if (signingOut) return;
                  setSigningOut(true);
                  // "local" clears this browser first, so it works even offline. The frame then goes to sign-in.
                  void account.supabase.auth.signOut({ scope: "local" });
                }}
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
              <Link href="/forgot-password">Change your password</Link>
            </div>
          </>
        ) : (
          <>
            <p>You&apos;re using Redline without an account.</p>
            <p className="quiet-text">This copy of Redline has no account service connected, so there&apos;s nothing to sign in to.</p>
          </>
        )}
      </div>
      <p className={styles.legal}>
        {/* With "#how" the landing page stays open for someone signed in. See OpenAppIfSignedIn. */}
        <Link href="/#how">How Redline works</Link>
        <Link href="/privacy">Privacy policy</Link>
        <Link href="/terms">Terms</Link>
      </p>
    </div>
  );
}
