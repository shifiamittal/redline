---
version: 1
slug: "design-landing-index-html"
primary_target: "design/landing/index.html"
related_targets: []
---

# Surface brief: landing page

Target: design/landing/index.html (standalone HTML/CSS/JS reference build; ported into Next.js at the site root in ticket 13).
Mode: Persuade.

## Scope
The public page at the site root, before sign-in. Ticket 13. Spec stories 45 to 48.

## Audience and job
The freelancer in PRD.md: a client has sent a contract and they must decide whether to sign it, with nobody checking it for them. Not a lawyer. Reads on a laptop or a phone equally.

## What it must prove
A contract turning into ranked flags, each showing the exact sentence it came from. One action: check a contract (leads to sign-up; free).

## Proof on hand
None real. The sample is an invented freelance design agreement with hand-written flags, labelled as a sample. Every quoted sentence is checked word for word against the sample text by design/landing/check-sample.py. Ticket 13 swaps it for a stored result from the real analysis.

## Constraints
- Claims nothing PRD.md excludes: no verdict on whether to sign, no legal advice, no scanned or photographed documents, no document types beyond what PRD.md serves (leases not mentioned).
- No prices beyond "free", no customers, quotes, usage figures, accuracy claims or comparisons.
- AI provider wording: only what is true now (file stays in the browser; text sent to an AI provider; nothing stored unless saved). "Doesn't keep or train on your contract" only once the OpenRouter settings are confirmed on.
- Fine contract wording: "We found no serious risks in what we checked." Never "safe". No green, no tick.
- Severity always written as a word; red means High only.
- WCAG 2.2 AA. Copy through the humanizer skill before commit.

## Open decisions
- docs/brand.md says plum marks only what the reader can act on; the chosen direction uses plum as the page ground in the opening and closing bands. Confirm or restrict.
- Privacy policy and terms links point at /privacy and /terms, which do not exist yet (ticket 14).
- Logo: wordmark only for now.

## Direction contract
THESIS: The contract is a real sheet of paper with coloured flags stuck to its edge, one per risky clause, so the reader sees where the risk is before reading any explanation. It refuses the category default of a headline beside a results screenshot.

OWN-WORLD: A plum desk (#5B2A6E) holding white paper sheets. Contract text set in Literata on the sheet; tabs, buttons and labels in Atkinson Hyperlegible Next. Flags are solid tabs in the severity colours (High #B3261E, Medium #8A5300, Low #4A5568) with the severity word in white, protruding past the sheet's right edge at the exact line. The flagged sentence takes its flag's tint. Notes are small white cards pinned beside the tabs. No rounded floating cards, no gradients.

STORY: The visitor sees a contract with four flags on it, worst at the top of the list; opens a flag and sees what that sentence says and does not cover, with the sentence tinted on the sheet; learns what Redline always checks, what it says when nothing serious is found, and what it does not do; presses "Check a contract".

FIRST VIEWPORT: Desktop: plum field; left column headline (Literata, ~4rem), one-sentence offer, white "Check a contract" button and a one-line privacy note; right, a tall white sheet of the sample contract running off the bottom edge, with four tabs out of its right edge at the flagged lines and the open flag's note card beside its tab. Phone: headline, offer and button first, then the sheet full width with tabs as narrow severity-word markers on its right edge and the open note under the sheet.

FORM: Sticky flags, position 1 of the grounded list (chosen as the pick card; the roll assigned position 3, numbered lines). seed:f325d2cf3f7e077b. Kept from declined challengers: absence is drawn (the checks that found nothing are listed as checked); one mark keys two places (the tab sits at the line and on the note); one colour for the one action; worst first is the page's own order.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature interaction: pressing a tab (mouse, touch or keyboard) selects that flag: its sentence takes the severity tint on the sheet, the note card moves to that tab and shows the flag text and the quoted sentence. One flag is open by default so nothing depends on interaction.
