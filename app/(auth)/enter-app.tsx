"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Shown on the sign-in pages to someone who is already signed in. */
export function EnterApp() {
  const router = useRouter();
  useEffect(() => router.replace("/app"), [router]);
  return <p role="status">You&apos;re signed in. Opening Redline…</p>;
}
