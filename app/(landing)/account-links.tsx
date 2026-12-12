"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAccount } from "../components/account-provider.tsx";

/**
 * Takes someone who is signed in from the site root to the app. Only the browser
 * knows about the session, so everyone gets the whole page first. A link to part
 * of the page, such as "/#how", is a request for the page itself and stays here.
 */
export function OpenAppIfSignedIn() {
  const { status } = useAccount();
  const router = useRouter();
  useEffect(() => {
    if (status !== "signed-in") return;
    const part = window.location.hash.slice(1);
    if (!part || !document.getElementById(part)) router.replace("/app");
  }, [status, router]);
  return null;
}

export function CheckContractButton() {
  const { status } = useAccount();
  return <Link className="button" href={status === "signed-in" ? "/app" : "/sign-up"}>Check a contract</Link>;
}

export function SignInLink() {
  const { status } = useAccount();
  return status === "signed-in" ? <Link href="/app">Open Redline</Link> : <Link href="/sign-in">Sign in</Link>;
}
