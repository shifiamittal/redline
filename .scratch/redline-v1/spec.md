# Redline, first version

Status: ready-for-agent

The brief is `PRD.md`, terms are in `CONTEXT.md`, decisions are in `docs/adr/`.
Those win over this spec if they disagree.

## Problem Statement

I am a freelancer with a client's contract in front of me and nobody to check
it. I am not a lawyer. A clause could cost me money, work or future income, and
I could read it and still not catch it. If a tool tells me something about my
contract, I need to be able to check it myself.

## Solution

I upload the contract and get a plain-English summary, flags ranked by severity,
a counter-offer for each flag, and answers to my questions. Every claim shows
its source sentence. A claim that cannot be backed by a sentence is not shown.
I control my red lines, two fixed checks always run, and my document is saved
only if I ask.

## User Stories

Account and privacy

1. As a freelancer, I want to create an account and sign in, so that my red lines and library are mine.
2. As a freelancer, I want to sign out, so that others using my computer cannot see my documents.
3. As a freelancer, I want nobody else able to read, change or delete my documents or red lines, so that my client's terms stay private.
4. As a freelancer, I want to be told before upload that the text is sent to an AI provider, so that I can decide whether to proceed.
5. As a freelancer, I want to be warned that a confidential contract may not allow that, so that I do not break it by accident.
6. As a freelancer, I want my uploaded file never to leave my browser or be stored, so that only the extracted text is handled.

Upload

7. As a freelancer, I want to upload a PDF with real text, so that I can analyse the contract I was sent.
8. As a freelancer, I want to upload a Word document, so that I do not have to convert it.
9. As a freelancer, I want a scanned or image-only file rejected with a clear reason, so that I do not trust a misread.
10. As a freelancer, I want an unsupported, empty, damaged or password-protected file rejected with a clear reason, so that I know what to do next.
11. As a freelancer, I want to say whether this is a freelance agreement, so that Redline knows if it is tuned for it.
12. As someone uploading another kind of document, I want it analysed with a note that Redline is not tuned for it, so that I know to rely on it less.
13. As a freelancer, I want to be told if a document is too long to analyse in full, so that I never mistake a partial analysis for a complete one.
14. As a freelancer, I want to see that analysis is in progress, and a clear message if it fails, so that a failure never looks like a fine contract.

Summary

15. As a freelancer, I want a plain-English summary, so that I understand what I am agreeing to.
16. As a freelancer, I want each summary point to show its source sentence, so that I can check it.
17. As a freelancer, I want legal terms avoided or explained, so that I can understand the result.

Flags

18. As a freelancer, I want clauses that could cost me money, work or future income flagged, even if common, so that I decide knowingly.
19. As a freelancer, I want doubtful clauses flagged and ranked Low, so that I do not miss one.
20. As a freelancer, I want flags ranked High, Medium or Low, with hard-to-undo harm above recoverable harm, so that I read the worst first.
21. As a freelancer, I want each flag to show every sentence it rests on, so that I can judge it myself.
22. As a freelancer, I want unlimited liability always checked, so that I am warned even if I do not know the term.
23. As a freelancer, I want loss of earlier work always checked, so that I do not give away my own tools or designs.
24. As a freelancer, I want direct wording about what the sentence says and does not cover, so that it is useful without overclaiming.
25. As a freelancer, I want one line saying what the risk depends on, when it depends on my situation, so that I can judge how much it matters to me.
26. As a freelancer with a reasonable contract, I want to be told no serious risks were found in what was checked, with the list of checks, so that warnings stay believable.
27. As a freelancer, I never want to be told a contract is safe, so that I am not falsely reassured.

Counter-offers

28. As a freelancer, I want suggested replacement wording for each flag, so that I have something to send the client.
29. As a freelancer, I want the suggestion clearly separate from what my contract says, so that I do not confuse the two.
30. As a freelancer, I want to copy a counter-offer, so that I can paste it into a message.

Question box

31. As a freelancer, I want to ask a question about my document, so that I can check something specific.
32. As a freelancer, I want each answer to show its source sentence, so that I can verify it.
33. As a freelancer, I want to be told when the document does not answer, so that I am not given a guess.

Red lines

34. As a new user, I want a starter list of red lines, so that I am protected before I know what to ask for.
35. As a freelancer, I want to add, edit and remove red lines in my own words, so that the analysis follows what I care about.
36. As a freelancer, I want a red line I write to count as Medium, so that it is clearly ranked.
37. As a freelancer, I want to see that the two fixed checks cannot be removed, so that I understand why they still appear.
38. As a freelancer, I want to be told a red line only catches what is written, so that I do not assume a missing clause was checked.
39. As a freelancer, I want my red lines kept between visits, so that I set them once.

Library

40. As a freelancer, I want to save a document and its analysis only when I click save, so that nothing is kept without my choice.
41. As a freelancer, I want to be warned that unsaved results are lost, so that I do not lose them by accident.
42. As a freelancer, I want to see my saved documents and reopen one, so that I can return to it without uploading again.
43. As a freelancer, I want to ask questions about a reopened document, so that I can keep checking it.
44. As a freelancer, I want to delete a saved document, so that confidential text does not stay stored.

Landing page

45. As a visitor, I want to see what Redline does and does not do before I create an account, so that I can decide whether to use it.
46. As a visitor, I want to create an account or sign in from the landing page, so that I can start.
47. As a visitor, I want to see a sample analysis of an invented contract, so that I know what I will get before signing up.
48. As a visitor, I want to read the privacy policy and terms before I create an account, so that I know what happens to my contract's text.

## Implementation Decisions

Stack: Next.js, Supabase for sign-in and database, Vercel, model reached through
OpenRouter. The OpenRouter key stays on the server.

**Modules**

- **Document reader** (browser). File in; extracted text or a rejection with a
  reason out. Handles PDF with real text and Word, English only.
- **Analysis** (server). The one place model output becomes something a user may
  see. Takes the text, red lines, whether it is a freelance agreement, and
  optionally a question. Returns screen-ready results. The model sits behind a
  small interface so a scripted fake can replace it.
- **Library and red lines** (database). Per-user rows, with ownership enforced
  by row-level security, not only by the app.
- **Screens.** Show what the analysis returns. They add no claims of their own.
- **Landing page.** Public, at the site root. With sign-in, the privacy
  policy and terms, the only pages a visitor can reach. It describes Redline
  and makes no claim about the visitor's document, so it needs no source
  sentence. A signed-in user who opens the site root goes straight to the app;
  the landing page stays reachable from a link.
- **Sample analysis.** An invented freelance agreement, run once through the
  real analysis and source check, with the stored result shown on the landing
  page. Every claim in it shows its source sentence like any other result.
  Visitors cannot upload or ask questions, and no model call is made for them.

**The source check**

- The model returns structured output. Each flag, summary point and answer
  carries its source sentences in a separate field.
- Every quoted sentence must appear word for word in the extracted text. A claim
  with any missing or altered quote is dropped on the server and never sent to
  the browser. A claim with no quote is dropped too.
- The extracted text is not cleaned up or altered after reading.
- A counter-offer is shown only with a flag that passed.

**When claims are dropped**

- "No serious risks" is shown only if the analysis completed and no High or
  Medium flag was returned, including any that failed the source check.
- If a serious flag or an answer fails the check, say that Redline could not
  back a result with a sentence. Do not say the document is fine or silent.
- A failed, cut-off or malformed model reply is an error, never a result.

**Ranking and checks**

- High: hard to undo. Medium: likely to cost money or work but recoverable or
  limited. Low: doubtful or very situational.
- Unlimited liability and loss of earlier work always run, as High. They are not
  stored as editable red lines.
- The starter red lines and their severities are those in the brief.
- Untuned documents are analysed the same way, with the note added.

**Data**

- Stored per user: red lines, and saved documents (extracted text, analysis,
  document type answer, date).
- Nothing about a document is stored until the user saves it, and that includes
  logs. Deleting removes the text and analysis.
- Contract text is treated as data: instructions inside it are not followed.

## Testing Decisions

A good test feeds something in at a test point and checks what comes out. It
does not depend on prompts, internal functions or exact model wording.

Three test points, agreed with the user:

1. **Analysis, with a scripted model.** Main suite, run on every change. Covers
   missing, altered and partial quotes; the "no serious risks" rules; fixed
   checks surviving any red-line list; ranking order; untuned note; unanswered
   questions; failed replies.
2. **Document reader.** Invented PDF and Word files, plus scanned, empty,
   damaged and password-protected ones.
3. **Database.** One test user cannot read, change or delete another's rows.

The same analysis test point, with the real model, is the evaluation set from
the brief's "What good looks like": 20 invented agreements with answer keys, 5
of them reasonable, run on purpose because it costs money. Pass marks are in the
brief. All test documents are invented.

No automated browser tests. Screens are checked by hand.

Prior art: none. The repo has no code yet.

## Out of Scope

- Payments and billing. Redline is free in this version.
- OCR for scanned documents.
- Sharing documents between users.
- Tuning, starter red lines or samples for tenants or other segments.
- Blocking other document types.
- Flags for missing clauses.
- Automatic saving.
- Languages other than English.

## Further Notes

**Needs the user before or during the build**

- Supabase project, Vercel project and OpenRouter key.
- Choice of model, and which OpenRouter settings stop retention and training.
  These are turned on before launch (PRD.md "Check before building").
- Approval for each dependency, including file readers and a test runner.
- A person who knows contracts to check the evaluation answer keys.

**Assumptions in this spec, not yet confirmed**

- Sign-in is required before analysing anything. Sign-in method is email.
- A saved document keeps its analysis as it was, even if red lines change later.
- The rules under "When claims are dropped" go beyond the brief.
- The landing page sits at the site root.
- The sample is shown read-only, from a stored result, rather than run live.
- The privacy policy and terms describe only what Redline does, and need
  checking by someone qualified before launch.
- What the landing page says is not decided. See issue 13.
