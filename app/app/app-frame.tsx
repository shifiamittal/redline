"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useAccount } from "../components/account-provider.tsx";
import { Wordmark } from "../components/wordmark.tsx";
import styles from "./app-frame.module.css";

/**
 * One entry per screen that exists. `icon` is the path data for a 24 by 24
 * outline. Account stays last.
 */
const SCREENS: readonly { href: string; label: string; icon: string }[] = [
  { href: "/app", label: "New check", icon: "M14 3.5H6.5v17h11V7L14 3.5ZM14 3.5V7h3.5M12 10.5v6M9 13.5h6" },
  { href: "/app/red-lines", label: "My red lines", icon: "M4.5 6.5h15M4.5 12h15M4.5 17.5h8" },
  { href: "/app/account", label: "Account", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0" },
];

/**
 * The frame around every app screen. It sends signed-out visitors to sign-in,
 * which is a convenience: the session lives in the browser, so the server check
 * and row-level security are what protect anything.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const { status } = useAccount();
  const router = useRouter();
  const pathname = usePathname();
  const turnedAway = status === "signed-out" || status === "unavailable";

  useEffect(() => {
    if (turnedAway) router.replace("/sign-in");
  }, [turnedAway, router]);

  if (status === "loading" || turnedAway) {
    return (
      <main id="main" className={styles.waiting}>
        <p role="status">{turnedAway ? "Taking you to sign in…" : "Opening Redline…"}</p>
        <noscript>
          <p>Redline needs JavaScript. Turn it on in your browser, then reload this page.</p>
        </noscript>
      </main>
    );
  }

  return (
    <div className={styles.frame}>
      <header className={styles.brand}>
        <Wordmark href="/app" label="Redline" />
      </header>
      <nav className={styles.nav} aria-label="Main">
        <ul>
          {SCREENS.map(({ href, label, icon }) => (
            <li key={href}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main" tabIndex={-1} className={styles.main}>{children}</main>
    </div>
  );
}
