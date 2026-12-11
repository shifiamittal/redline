# Redline

Web app: a user uploads a contract, lease, freelance agreement or terms of
service. It returns a plain-English summary, risky clauses ranked by severity
with the exact source sentence, a drafted counter-offer per flagged clause, a
question box answering only from the document, an editable list of the user's
own red lines that drives the analysis, and a saved library of past documents.
A public landing page explains the product, shows a sample analysis of an
invented contract, and leads to sign-in. Privacy policy and terms pages sit
alongside it. Redline is free in this version.

This version exists to prove the analysis can be trusted. Nothing ships that
makes it less trustworthy.

## Read before working
- research/summary.md: user research. Read it before deciding what the product should do.
- PRD.md: the brief. Read it before building.

## Settled decisions (do not reinterpret)
- Next.js, Supabase for auth and database, deployed on Vercel.
- The uploaded file is parsed in the browser. Only extracted text is stored, never the file.
- The product calls its model through OpenRouter.
- Every risk flag cites the exact sentence it came from. A flag whose source
  cannot be shown is a bug, so do not render it.

## Scope
- Build only the capabilities listed above, then stop.
- If something looks like the obvious next step and is not listed, ask first.
- Excluded on purpose, do not build or stub: payments and billing, OCR for
  scanned documents, sharing a document between users.
- OCR is excluded because a citation is worthless if the text it points at was
  misread. Reject scanned or image-only files with a clear message instead.

## Standing rules
- Keep credentials in .env.local (gitignored). Never commit a secret: a key is
  public the moment it is pushed and must be rotated.
- The GitHub repo is public. Never commit real contracts, test uploads or any
  user data. Use invented sample documents only.
- The OpenRouter key stays server-side. Never expose it to the browser or
  prefix it with NEXT_PUBLIC_.
- Library rows belong to one user. Enforce this in Supabase, not only in the UI.
- State only what the document says. Where the text does not support a claim,
  the product does not make it. This applies to the summary, counter-offers
  and the question box. When the document does not answer, say so.
- Ask before adding a dependency.

## Working unattended
- If you hit a decision this file does not cover, do not widen scope to get
  unblocked. Stop that piece, say what you need, and move to unrelated work.
- Do not mark something done until you have run it. Report failing tests or
  skipped steps as they are.
- Commit in small steps, never to rewrite or force-push history.

## Agent skills

### Issue tracker
Local markdown under `.scratch/<feature>/`, committed to git. See `docs/agents/issue-tracker.md`.

### Triage labels
Default five-role vocabulary, kept as `Status:` lines in issue files. See `docs/agents/triage-labels.md`.

### Domain docs
Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Copy
All copy a user reads in this product, meaning the landing page, UI labels,
error messages and empty states, has to be run through the humanizer skill
before it is committed. Copy that reads as though a model wrote it is a defect,
not a matter of taste.

## Design
Use the impeccable skill when designing, building or reviewing any frontend
or UI.
