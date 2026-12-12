---
name: Redline
description: A contract as a real sheet of paper, with a severity flag stuck to its edge at every risky line.
colors:
  plum: "#5B2A6E"
  on-plum: "#FFFFFF"
  page: "#F7F5FA"
  paper: "#FFFFFF"
  ink: "#221B2A"
  muted: "#5E5468"
  rule: "#DCD4E2"
  high: "#B3261E"
  high-tint: "#FBE9E7"
  medium: "#8A5300"
  medium-tint: "#FBF0DC"
  low: "#4A5568"
  low-tint: "#E9EDF3"
  on-severity: "#FFFFFF"
typography:
  display:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(2rem, 4.4vw, 3.75rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  display-phone:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "1.95rem"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(1.9rem, 3.6vw, 2.75rem)"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline-close:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(1.9rem, 4vw, 3.1rem)"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  wordmark:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "1.65rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "1.4rem"
    fontWeight: 600
    lineHeight: 1.25
  doc-title:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(1.2rem, 2vw, 1.45rem)"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.005em"
  doc-title-phone:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "1.05rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.005em"
  verdict:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "1.2rem"
    fontWeight: 400
    lineHeight: 1.45
  document:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "clamp(1rem, 1.35vw, 1.1rem)"
    fontWeight: 400
    lineHeight: 1.75
  quote:
    fontFamily: "Literata, Charter, Iowan Old Style, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  lede:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(1.125rem, 1.6vw, 1.3rem)"
    fontWeight: 400
    lineHeight: 1.55
  button:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "tnum"
  claim:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.1rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  caption:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.2
  note-compact:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.4
  note-source:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.6
  meta:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 400
    lineHeight: 1.6
  severity-label:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.09em"
  severity-label-row:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 800
    lineHeight: 1.6
    letterSpacing: "0.09em"
  severity-label-phone:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.06em"
rounded:
  focus: "2px"
  button: "3px"
  tab: "4px"
spacing:
  gutter: "clamp(1.25rem, 4vw, 3.5rem)"
  section: "clamp(3.5rem, 8vw, 6.5rem)"
  tab-width: "clamp(4.75rem, 13vw, 11.5rem)"
  row: "1.4rem"
components:
  button-primary:
    backgroundColor: "{colors.plum}"
    textColor: "{colors.on-plum}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: "0 1.75rem"
    height: "3.5rem"
  header-bar:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    typography: "{typography.wordmark}"
    padding: "1.25rem {spacing.gutter}"
  sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.document}"
    padding: "clamp(1.5rem, 4vw, 3rem) clamp(1.25rem, 3.5vw, 2.75rem)"
  tab-high:
    backgroundColor: "{colors.high}"
    textColor: "{colors.on-severity}"
    typography: "{typography.severity-label}"
    rounded: "{rounded.tab}"
    padding: "0.45rem 0.7rem 0.45rem 0.8rem"
    width: "{spacing.tab-width}"
    height: "2.75rem"
  tab-medium:
    backgroundColor: "{colors.medium}"
    textColor: "{colors.on-severity}"
    typography: "{typography.severity-label}"
    rounded: "{rounded.tab}"
    width: "{spacing.tab-width}"
  tab-low:
    backgroundColor: "{colors.low}"
    textColor: "{colors.on-severity}"
    typography: "{typography.severity-label}"
    rounded: "{rounded.tab}"
    width: "{spacing.tab-width}"
  note-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    width: "30rem"
  note-card-pinned:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.note-compact}"
    width: "{spacing.tab-width}"
  quote-high:
    backgroundColor: "{colors.high-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.quote}"
    padding: "0.55rem 0.8rem"
  quote-medium:
    backgroundColor: "{colors.medium-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.quote}"
  quote-low:
    backgroundColor: "{colors.low-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.quote}"
  flag-row-severity:
    backgroundColor: "{colors.high}"
    textColor: "{colors.on-severity}"
    typography: "{typography.severity-label-row}"
    width: "6.25rem"
---

# Design System: Redline

## Overview
**Creative North Star: "The Flagged Sheet"**

Every surface is a white sheet of paper lying on a pale lavender desk, and every risk is a solid coloured tab stuck to the sheet's right edge at the exact line it is about. The reader sees where the risk is before reading any explanation. The tab, the tinted sentence and the note card are one mark keyed in three places: the tab sits at the line, the line takes the tab's tint, and the note repeats the tab's colour in its head. That linkage is what makes a claim checkable, and checkability is the product.

The world is physical and quiet. Paper is square-cornered and lifted off the desk by soft, plum-black shadows; tabs protrude past the paper and slide out from under it. Plum is kept for what the reader can act on: the button, links, the wordmark and focus. There are no gradients, no rounded floating cards, no decorative illustration and no green. Contract text is set in Literata so it reads as a document; everything Redline itself says is set in Atkinson Hyperlegible Next so it reads as plain help. Worst first is the order of everything: the tab animation, the flag list, the note's rank line.

This system was recorded from the landing page reference build (design/landing/). The app shell behind sign-in is briefed but not built; guidance for it below is marked as such.

**Key Characteristics:**
- White sheets on a lavender Page desk; the sheet is the working surface.
- Plum only on things the reader can act on; never as a ground.
- Solid severity tabs on the sheet's right edge, with the severity word always written.
- The flagged sentence takes its flag's tint; the claim and its evidence visibly connect.
- Literata for the document, Atkinson Hyperlegible Next for Redline's voice.
- Square paper, soft tinted shadows, one authored motion (tabs sliding out, worst first).

### Open decisions (not resolved by this document)
- **Logo.** A wordmark only: "Redline" in Literata 600 beside a small tab-shaped mark. No full logo is decided.
- **Dark mode.** Undecided. No dark tokens exist.

Resolved: plum as ground. The user chose the soft lavender desk; plum now marks only actions, as docs/brand.md says.

## Colors
One brand colour kept for actions, three severity colours with matching tints, and a lavender-leaning neutral family tinted toward plum.

### Primary
- **Desk Plum** (#5B2A6E): the primary button's fill, links, header links, the wordmark and its tab mark, focus outlines, text selection and the caret. Never a ground.
- **On Plum** (#FFFFFF): text on a plum fill (the primary button, selected text).

### Severity
- **High Red** (#B3261E) with **High Tint** (#FBE9E7): High flags only.
- **Medium Umber** (#8A5300) with **Medium Tint** (#FBF0DC): Medium flags.
- **Low Slate** (#4A5568) with **Low Tint** (#E9EDF3): Low flags; means doubtful or situational, never "good".
- **On Severity** (#FFFFFF): the severity word on a tab, note head or flag-row column. The build writes it as a literal `#fff`.

### Neutral
- **Page** (#F7F5FA): the desk. Ground of the header, the opening band, the paper sections, the closing band and the footer.
- **Paper** (#FFFFFF): sheets, list sheets and note cards.
- **Ink** (#221B2A): headlines, body and document text, on Page and on Paper.
- **Muted Ink** (#5E5468): secondary text (lede, privacy line, sample label, clause numbers, parties line, section ledes, "From clause" lines, footer); 7.0:1 on Paper.
- **Rule** (#DCD4E2): 1px hairlines under the header, above the closing band, and between flag rows, check rows and limits.

### Named Rules
**The Plum Is for Acting Rule.** Plum marks only what the reader can press or follow: the primary button, links, the wordmark and focus. It is never the ground of a band, bar or card.

**The Plum Is Never a Severity Rule.** Plum never marks risk, and no severity colour is used for anything but its own severity. Red means High only: no red buttons, red decoration or red emphasis.

**The No Green Rule.** There is no green and no tick anywhere. A contract with nothing flagged gets "We found no serious risks in what we checked." in ordinary text, with the list of checks.

**The Tinted Evidence Rule.** A flagged sentence, on the sheet or quoted, always sits on its own severity's tint, so the claim and its source read as one thing.

## Typography
**Document Font:** Literata (self-hosted variable, 200 to 900, roman and italic), falling back to Charter, Iowan Old Style, Georgia, serif. Used for headlines, contract text, quoted source sentences, the verdict line and the wordmark; it makes the sheet read as a real document.
**Voice Font:** Atkinson Hyperlegible Next (self-hosted variable, 200 to 800), falling back to system-ui. Used for everything Redline says: lede, body, buttons, tabs, note cards, navigation. Chosen for legibility by readers who are not lawyers. Tabular numerals are on page-wide.

### Hierarchy
The ramp is recorded as the build uses it. Phone sizes (below 40rem) are their own roles because the build sets them as fixed steps, not as the clamp's floor.

**Literata: the document's voice**
- **Display** (400, clamp(2rem, 4.4vw, 3.75rem), 1.05, -0.025em, balanced): the one page headline. **Display Phone** (1.95rem) below 40rem.
- **Headline** (400, clamp(1.9rem, 3.6vw, 2.75rem), 1.1, -0.02em, balanced): section headings. **Headline Close** (clamp(1.9rem, 4vw, 3.1rem)) for the closing band only.
- **Wordmark** (600, 1.65rem, 1, -0.01em): "Redline" in the header, in Desk Plum.
- **Title** (600, 1.4rem, 1.25): check-row headings.
- **Doc Title** (600, clamp(1.2rem, 2vw, 1.45rem), 1.25, -0.005em): the contract's title on the sheet. **Doc Title Phone** (1.05rem) below 40rem.
- **Verdict** (400, 1.2rem, 1.45): the "We found no serious risks in what we checked." line.
- **Document** (400, clamp(1rem, 1.35vw, 1.1rem), 1.75; 1.6 on phone): clause text on the sheet. The parties line is Literata italic, 1rem (0.9rem on phone), Muted Ink.
- **Quote** (400, 1rem, 1.65): the exact source sentence under a claim, on its tint.

**Atkinson Hyperlegible Next: Redline's voice**
- **Lede** (400, clamp(1.125rem, 1.6vw, 1.3rem), 1.55, Muted Ink, ~32rem measure): the line under the headline. 1rem at 1.5 on phone.
- **Button** (700, 1.15rem, 1): the primary action label. The limits list runs at the same 1.15rem at body weight.
- **Body** (400, 1.125rem, 1.6, ~40rem measure): the page default.
- **Claim** (400, 1.1rem, 1.5, ~44rem measure): a claim in a flag row. "Free" beside the button uses this size at 700.
- **Small** (400, 1rem): note-card claims (1.45), header links, the privacy line, and the 700 "Also checked, nothing flagged" heading in Muted Ink.
- **Caption** (400, 0.95rem): sample label, clause numbers (1.9 line-height, Muted Ink), the tab's gist (1.2), footer.
- **Note Compact** (400, 0.9rem, 1.4): the claim in a note pinned beside its tab.
- **Note Source** (400, 0.88rem, Muted Ink): the note's "From clause" line.
- **Meta** (400, 0.85rem): the note's rank ("1 of 4, worst first"); the sample label on phone.
- **Severity Label** (800, 0.8rem, uppercase, 0.09em): the severity word on a tab and a note head. **Severity Label Row** (0.85rem) in the flag-row and check-row column. **Severity Label Phone** (0.72rem, 0.06em) on phone tabs.

### Named Rules
**The Two Voices Rule.** Literata is the document's voice and Atkinson Hyperlegible Next is Redline's. Never set a claim in Literata or a quoted sentence in Atkinson.

**The Severity Word Rule.** Uppercase tracked type exists only to write a severity word (High, Medium, Low) on its own colour. It is never used as a section label, eyebrow or kicker.

## Layout
- **Gutter:** clamp(1.25rem, 4vw, 3.5rem) on every band.
- **Bands:** header, opening band, paper sections, closing band and footer all sit on Page. A 1px Rule hairline closes the header and opens the closing band; nothing else divides the bands.
- **Sections:** paper sections pad clamp(3.5rem, 8vw, 6.5rem) top; inner content caps at 62rem, centred. Prose caps near 40rem; claims and quotes at 44rem; check rows at 46rem.
- **Opening band (desk):** one column below 60rem; from 60rem, two columns (offer at minmax(24rem, 36rem), sheet in the rest) with the offer sticky at 2rem. The sheet caps at 46rem and keeps a right padding equal to the tab width so tabs have room to protrude.
- **Tab width:** clamp(4.75rem, 13vw, 11.5rem); 13rem from 75rem, where the open note card pins in the tab column, below or above its tab.
- **Flag rows and check rows:** a 6.25rem severity column, then content, 1.4rem column gap, separated by 1px Rule hairlines. On phone the severity column becomes a full-width strip above the content.
- **Breakpoints:** 40rem (phone: offer, button, sheet, then privacy line; tabs narrow to the severity word with the gist kept for screen readers), 60rem (two-column desk), 75rem (note pinned in the tab column).
- **Clause grid:** 2.6rem number column (2.2rem on phone), then text.

### Extending to the app shell (not yet built)
Guidance from .impeccable/surfaces/app-shell.md, not evidenced by any build yet:
- The result screen is the landing sheet at working scale: same tabs, same tints, same note card. The sheet always gets the widest column.
- The frame (a narrow rail on desktop with New check, Library, My red lines and account; a bottom bar on phone) follows the landing's resolved rule: a Page ground with Rule hairlines, and plum only on what can be pressed.
- Working surfaces are white sheets on Page. Worst first is the vertical order of the flag list and of the notes on phone.
- A counter-offer is kept visibly separate from the claim and the source sentence (built: see Suggested Wording).
- The primary action uses the built Primary Button (plum fill, white text).

## Elevation & Depth
Paper is lifted, never floating. Every paper shadow is tinted plum-black (rgba(20, 6, 28, …)), pairs a tight contact shadow with a long soft drop, and sits directly under square paper. The primary button is the one exception: its long drop is tinted plum (rgba(91, 42, 110, …)) so it reads as coloured ink, not paper. No hard offset shadows, no glows.

**Shadow Vocabulary:**
- **Sheet** (`0 2px 3px rgba(20,6,28,.18), 0 30px 60px -20px rgba(20,6,28,.55)`): the contract sheet in the opening band; the deepest lift on the page.
- **List sheet** (`0 2px 3px rgba(20,6,28,.1), 0 24px 48px -28px rgba(20,6,28,.35)`): paper in the sections below; lighter, as supporting paper.
- **Note card** (`0 2px 3px rgba(20,6,28,.18), 0 18px 34px -16px rgba(20,6,28,.5)`).
- **Tab** (`0 2px 2px rgba(20,6,28,.22), 0 10px 18px -10px rgba(20,6,28,.5)`); open tab deepens to `0 2px 2px rgba(20,6,28,.25), 0 14px 26px -10px rgba(20,6,28,.6)`.
- **Primary button** (`0 2px 4px rgba(20,6,28,.18), 0 10px 22px -12px rgba(91,42,110,.55)`); hover `0 3px 6px rgba(20,6,28,.18), 0 16px 28px -14px rgba(91,42,110,.6)`; pressed `0 1px 3px rgba(20,6,28,.25)`.

### Named Rules
**The Tab Under the Paper Rule.** A tab is stuck under the sheet's edge: it slides out from beneath it and is clipped while under the paper, so it never crosses the contract text.

## Shapes
Paper is square: sheets, list sheets and note cards have no radius. The only curves are small and functional, three steps in all:
- **Tab** (4px): a tab rounds its two outer corners only (`border-radius: 0 4px 4px 0`); the edge under the paper stays square. The wordmark's mark is the same tab shape.
- **Button** (3px): the primary button.
- **Focus** (2px): focus outlines.

Hairlines are 1px Rule; the open clause underlines with a 2px inset bottom edge in its severity colour.

## Components

### Primary Button
Solid and plain, the one thing on the page in full plum. Desk Plum fill, On Plum text, Atkinson 700 at 1.15rem, minimum height 3.5rem, 0 1.75rem padding, 3px radius, plum-tinted soft shadow. Hover lifts 1px and deepens the shadow; active presses 1px down and flattens it; focus is the global 3px Desk Plum outline at 3px offset. Always followed by a bold "Free". The same button serves the opening and closing bands; it is the only button variant built.

### Links and Navigation
Links are Desk Plum with a 1px underline at 0.2em offset, thickening to 2px on hover. Header: a Page bar closed by a 1px Rule hairline, the wordmark left (Literata 600, 1.65rem, -0.01em, Desk Plum, tab mark at 0.6em by 0.95em), plain Desk Plum text links right with no underline until hover. Focus everywhere is a 3px Desk Plum outline; 3px offset, 2px radius. A skip link (Paper, Desk Plum, 700) sits above the header.

### The Sheet (signature)
White paper, Ink text, Literata. Title in Literata 600, parties line in italic Muted Ink, then numbered clauses (Atkinson number in Muted Ink, Literata text at 1.75 line-height). An open flagged clause takes its severity tint behind the text with a 2px severity underline. A Muted Ink caption above the sheet says it is a sample.

### Flag Tab (signature)
A solid severity-coloured tab, absolutely placed at the flagged line, protruding past the sheet's right edge by clamp(1.25rem, 3.5vw, 2.75rem). It carries the severity word (Severity Label) over a short gist (Caption, 1.2). Minimum target 2.75rem. Hover slides it 4px out; the open tab sits 8px out with a deeper shadow and `aria-expanded="true"`. Focus is a 3px Desk Plum outline at 2px offset. On phone the gist is visually hidden and the tab shows only the severity word. Up and Down arrows move between tabs. Tabs never move off their clause lines, whatever the note does. One flag is open by default so nothing depends on interaction.

### Note Card
A white card with a solid severity head strip (severity word left, rank such as "1 of 4, worst first" right), the claim in Atkinson, then a "From clause" line in Muted Ink pointing at the sentence tinted on the sheet. The landing build does not repeat the quote inside the card (the direction contract asked for it); the evidence is the tinted line beside it. Announced through a polite live region.

Placement: under the sheet below 75rem. From 75rem the note pins in the tab column at the tab's width, in the free space directly below its tab; if it would reach the next tab, it goes directly above its tab instead (clear of the previous one); if neither fits, it falls back under the sheet. The tabs themselves never shift to make room. Pinned, the head drops the severity word (the tab beside it says it), the claim drops to Note Compact, and the "From clause" line is hidden because the tab sits on its tinted sentence.

In the app the note also holds the suggested wording, so it is taller. There it pins beside the sheet only if it also fits in the window; otherwise it goes under its paragraph. It is held by the edge that touches the tab, so it grows away from the tab.

### Suggested Wording (app note)
A counter-offer, below the claim and after a Rule hairline: an Atkinson 700 heading, "Suggested wording"; a line saying Redline wrote it and it isn't in the contract; the wording in Atkinson on Paper inside a 1px dashed Muted Ink outline; a secondary button, "Copy this wording"; then a status line in text. Never on a severity tint and never in Literata, which belong to the contract's own words.

### Source Quote
The exact sentence, word for word, in Literata on its severity tint, padded 0.55rem 0.8rem. Always directly under the claim it supports.

### Flag Row and Check Row
List-sheet rows: a 6.25rem solid severity column holding the severity word, then the claim and its quote (flag row) or a Literata title and body (check row). Rows split by Rule hairlines. Plain check rows (no severity) keep the column empty. Checks that found nothing are listed as checked, in ordinary text, under a plain Atkinson 700 heading in Muted Ink.

### Limits List
A plain list between Rule hairlines, 1.15rem, no bullets, no icons.

## Do's and Don'ts

### Do:
- **Do** write the severity word (High, Medium, Low) on every flag, tab, note head and flag row; colour alone is never enough.
- **Do** put every flagged sentence on its severity tint (#FBE9E7, #FBF0DC, #E9EDF3), on the sheet and in quotes.
- **Do** order everything worst first: tab animation, flag list, note rank.
- **Do** set contract text and quotes in Literata, and everything Redline says in Atkinson Hyperlegible Next.
- **Do** keep every band on Page (#F7F5FA) with Ink text, divided only by 1px Rule (#DCD4E2) hairlines.
- **Do** keep paper square and lift it with the plum-black paired shadows listed above.
- **Do** list the checks that found nothing, in ordinary text.
- **Do** keep tab targets at least 2.75rem tall and focus outlines 3px Desk Plum.
- **Do** keep tabs fixed on their clause lines; move the note, never a tab.
- **Do** respect reduced motion: the tab slide-out and note reveal run only under `prefers-reduced-motion: no-preference`.

### Don't:
- **Don't** use Desk Plum (#5B2A6E) as the ground of a header, band, bar or card; it marks actions only.
- **Don't** use High Red (#B3261E) for anything but a High flag.
- **Don't** use plum to mark a risk, or any severity colour as decoration.
- **Don't** use green, ticks or the word "safe" for a clean result.
- **Don't** use uppercase tracked labels for anything except the severity word: no eyebrows or kickers above headings.
- **Don't** round the paper, float rounded cards, or use gradients.
- **Don't** show a claim without its source sentence beside it.
- **Don't** add a second authored motion; the tabs sliding out from under the sheet is the one.
