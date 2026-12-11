# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Settled in CLAUDE.md: Next.js, Supabase for auth and database, deployed on
Vercel. The model is called through OpenRouter, server-side only.

## Users

A freelancer who has been sent a client's contract and has to decide whether to
sign it, with nobody checking it for them. They are not a lawyer and may not
know terms such as "liability" or "IP assignment". Every word on screen must
make sense to them.

Tenants are not served. A lease can be uploaded and is analysed, but gets no
tuning, starter red lines or samples, and the result says Redline is not tuned
for it.

Used equally on laptop and phone. Neither screen size is secondary.

## Product Purpose

Redline reads a contract and shows what in it could cost the freelancer money,
work or future income: a plain-English summary, risky clauses ranked by
severity, a drafted counter-offer per flag, a question box that answers only
from the document, an editable list of the user's red lines, and a library of
documents they chose to save.

Version one exists to test one thing: whether the analysis can be trusted. It
is deployed on the web for real users to find and try.
Success is measured by the tests in PRD.md ("What good looks like"), not by
usage.

## Positioning

Every claim is checkable. Each flag, summary point and answer is shown with the
exact sentence from the document it rests on, found word for word in the stored
text. A claim whose sentence cannot be shown is not displayed. Only two messages
appear without a source sentence: "the document does not answer this" and "We
found no serious risks in what we checked".

Cheap tools already flag clauses and suggest wording, and the research found no
evidence on whether they quote sources. The research verdict is that Redline is
not yet supported as a differentiated product; this headline is the bet.

## Operating Context

The freelancer has a contract from a client, often a PDF or Word file, and is
deciding whether to sign, ask for changes, or walk away. They negotiate alone.
Objecting to a clause can cost them the job, so a counter-offer has to be
usable as written.

Before upload they are warned that the text goes to an AI provider and that a
confidential contract may not allow that.

## Capabilities and Constraints

In version one:
- Public landing page, before sign-in, with a read-only sample analysis of an
  invented contract. Signed-in users opening the site root go to the app.
- Privacy policy and terms of use, describing only what Redline does.
- Free. No payments or billing.
- Sign in. Red lines and saved documents belong to one user, enforced in the
  database.
- Upload PDF with real text, or Word, in English. Parsed in the browser; the
  file is never stored. Scanned or image-only files are rejected with a clear
  message (no OCR).
- The user says at upload whether it is a freelance agreement.
- Summary, ranked flags, counter-offers and question box, each with source
  sentences.
- Editable red lines, starting from a ready-made list, plus two fixed checks
  that cannot be removed: unlimited liability, and losing earlier work.
- A fine contract is reported as "We found no serious risks in what we
  checked", with the list of checks. Never "safe".
- Text is stored only when the user clicks "Save to library".

Severity: High (hard to undo), Medium (likely to cost money or work, but
recoverable or limited), Low (doubtful or situational; also called "minor").

Not built: payments and billing, OCR, sharing between users, flags for missing
clauses, automatic saving, blocking other document types.

Terms: CONTEXT.md. Decisions: docs/adr/.

## Brand Commitments

Name: Redline. Colour direction and rules: docs/brand.md (Plum). Plum marks
what the user can act on and is never a severity; red means High only; no green
or tick for a fine contract; the severity word is always written.

Voice: direct and limited to the sentence. Say firmly what the sentence says
and what it does not cover; where the risk depends on the user's situation, one
line says on what. Not "may potentially affect you", not "you will lose money".

All user-facing copy goes through the humanizer skill before commit.

Not decided: logo, typeface, dark mode.

## Evidence on Hand

Research in research/ (summary.md first). No testimonials, users, usage data or
pricing. The Product Hunt quote is from a competitor's founder and must be
checked against the page before public use. Sample contracts must be invented,
never real.

## Product Principles

1. A claim the user cannot check is not shown.
2. Say only what the document says; when it does not answer, say so.
3. Flag when in doubt and rank it low, rather than miss a clause.
4. Harm that is hard to undo ranks above harm that is likely but recoverable.
5. Store nothing the user did not choose to save.

## Accessibility & Inclusion

WCAG 2.2 AA. Readers may not know legal terms, so plain language is part of
accessibility here. Severity is never shown by colour alone.
