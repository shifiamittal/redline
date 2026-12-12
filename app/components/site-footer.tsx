import Link from "next/link";
import styles from "./site-footer.module.css";

/** The footer of every page outside the app. */
export function SiteFooter() {
  return (
    <footer className={styles.foot}>
      <p>Redline doesn&apos;t give legal advice.</p>
      <nav aria-label="Legal">
        <Link href="/privacy">Privacy policy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
    </footer>
  );
}
