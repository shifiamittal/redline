import type { ReactNode } from "react";
import { SiteFooter } from "../components/site-footer.tsx";
import { Wordmark } from "../components/wordmark.tsx";
import styles from "./legal.module.css";

/** Static pages anyone can read, signed in or not and with or without Supabase. */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className={styles.top}>
        <Wordmark href="/" label="Redline home" />
        <nav aria-label="Site">
          {/* The landing page is a static file outside the app, so it needs a full page load. */}
          <a href="/#how">How it works</a>
        </nav>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <article className={`sheet ${styles.text}`}>{children}</article>
      </main>
      <SiteFooter />
    </>
  );
}
