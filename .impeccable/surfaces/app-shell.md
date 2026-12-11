---
version: 1
slug: "app-shell"
primary_target: "app/shell"
related_targets: []
---

# Surface brief: app shell (behind sign-in)

Target: app/shell (not built; brief only).
Mode: Operate.

## Scope
The frame every signed-in screen sits in: upload a document, the result (summary, ranked flags with counter-offers, and the "no serious risks" result), the question box, the reader's red lines, and the library. Tickets 02 to 10.

Upload only: PDF with real text, or Word, in English. Pasting text is not in PRD.md and is left out unless PRD.md adds it.

## Audience and job
The same freelancer, signed in, with one contract open, deciding what to accept and what to push back on. Laptop and phone equally.

## Jobs and states
- Upload: choose a file; say whether it is a freelance agreement; see the AI-provider warning first. States: idle, reading, rejected (scanned, image-only, empty, damaged, password-protected, unsupported, too long), analysing, failed.
- Result: the contract sheet with flag tabs at the flagged lines, worst first; a flag opens its note with the source sentence(s), what the sentence does not cover, the "depends on" line, and the counter-offer kept visibly separate as suggested wording with a copy button. Summary points each show their sentence. Untuned-document note. "We found no serious risks in what we checked" with the list of checks, in ordinary text. "Could not back a result with a sentence" when a claim was dropped. Unsaved-result warning and "Save to library".
- Question box: answers show their sentence; "The document does not answer this" when it does not.
- My red lines: starter list, add, edit, remove; the two fixed checks shown as not removable; note that a red line only catches what is written.
- Library: saved documents, reopen, delete.

## Direction (inherits the landing page's world)
- Plum desk becomes a quiet frame only: navigation and the one primary action per screen. Working surfaces are white sheets.
- The result screen is the landing page's sheet at working scale: same tabs, same tints, same note card. The landing page's sample is a preview of this exact screen.
- Worst first is the vertical order of the flag list and of the tabs' note list on phones.
- Fixed checks that found nothing are listed as checked.
- Navigation: desktop, a narrow plum rail (New check, Library, My red lines, account); phone, the same three as a bottom bar. The sheet always gets the widest column.
- Type: Literata for document text and quotes; Atkinson Hyperlegible Next for everything the app says.

## Constraints
Same as the landing page: severity word always written, red for High only, no green or tick, WCAG 2.2 AA, no claim without its sentence, copy through the humanizer skill.

## Open decisions
- Plum as a frame colour versus docs/brand.md's "plum marks what the reader can act on".
- Dark mode (brand.md: not decided).
