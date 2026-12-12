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
  // The landing page is a static file outside the app, so it needs a full page load.
  return href === "/" ? (
    <a className="wordmark" href={href} aria-label={label}>{content}</a>
  ) : (
    <Link className="wordmark" href={href} aria-label={label}>{content}</Link>
  );
}
