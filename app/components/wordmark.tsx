import Link from "next/link";

export function Wordmark({ href, label }: { href: string; label: string }) {
  const content = (
    <>
      <svg viewBox="0 0 14 22" aria-hidden="true">
        <path d="M0 0h10a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H0z" />
      </svg>
      <span>Redline</span>
    </>
  );
  // A full page load, so that someone signed in goes to the app even when they are already on the landing page.
  return href === "/" ? (
    <a className="wordmark" href={href} aria-label={label}>{content}</a>
  ) : (
    <Link className="wordmark" href={href} aria-label={label}>{content}</Link>
  );
}
