import type { ReactNode } from "react";
import { SiteFooter } from "../components/site-footer.tsx";
import { Wordmark } from "../components/wordmark.tsx";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className={styles.top}>
        <Wordmark href="/" label="Redline home" />
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <div className="sheet">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
