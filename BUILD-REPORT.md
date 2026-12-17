# Build report

Every ticket is built and none is blocked. Five of the 14 are done. The other nine
need something only you can provide, such as a Supabase project. The analysis missed
two of your brief's pass marks, so read the evaluation section before you launch.

Everything is on the branch `build/v1`. `main` and the live site are unchanged.

## Run these first

```
cd "$HOME/Desktop/Redline build"
export PATH="$HOME/.local/node/bin:$PATH"
git checkout build/v1 && git pull
npm ci
npm test
npm run build
npm run smoke
npm run dev
```

Then open http://localhost:3000. Until Supabase is set up, you can check a contract
on your own computer, but the library and saved red lines say they need an account.
`npm run smoke` costs less than one cent.

To make Node available in every terminal, add the `export` line to `~/.zshrc`.

## Tickets

| Ticket | State | What is left |
|---|---|---|
| 01 Sign-in | Needs you | Try sign-up, sign-in and sign-out on a real Supabase project and on Vercel |
| 02 Upload and checked flags | Done | |
| 03 Real model | Needs you | Analyse an invented PDF on the deployed site |
| 04 Ranking and red lines | Done | |
| 05 Edit my red lines | Needs you | Check on real Supabase that edits survive signing out and in |
| 06 Summary | Needs you | 4 of 182 points went slightly beyond their sentences. Decide if that is acceptable |
| 07 Counter-offers | Done | |
| 08 Question box | Done | |
| 09 Word files and rejections | Done | |
| 10 Library | Needs you | Try it on real Supabase |
| 11 Test agreements | Needs you | A contracts expert has to check the answer keys |
| 12 Evaluation | Needs you | Two rows failed. Three rows and the harmless count need a person, using `evaluation/REVIEW.md` |
| 13 Landing page | Needs you | Confirm the OpenRouter settings before adding the line about the provider not keeping text |
| 14 Privacy and terms | Needs you | Your name and contact, and a check by someone qualified |

## Final checks

- Typecheck and `npm run build` pass. `npm test` passes, 665 of 665.
- `npm run smoke` ran the two fixture contracts through the real model on 12
  December 2026.
  - Contract with planted risks: the model returned 8 flags and all 8 passed the
    source check (4 High, 2 Medium, 2 Low). They match the 8 planted clauses and
    their severities.
  - Clean contract: 1 flag, Low, passed the source check. Redline said it found no
    serious risks in what it checked.
  - All 6 questions came out right.
  - I ran it twice because I cut off the output of the first run. In that run the
    planted contract gave the same 8 flags, and one true summary point was dropped
    by the number check.
- These two contracts were used to tune the prompts, so a good result on them proves
  little. The evaluation is the fairer test.

## Not verified

- Anything on a real Supabase project: sign-up, emails, password reset, red lines,
  the library, and the rule that nobody can reach another person's rows. The rules
  were tested by running the real migration files in a local Postgres.
- The deployed site. Nothing from this branch was tried on Vercel.
- Safari, Firefox, a real phone and screen readers. Screens were viewed in Chrome at
  phone and laptop widths.
- The OpenRouter account's privacy settings.
- Two tabs changing the same list or library at the same instant.

## Answers the owner gave before leaving

- Push to the branch `build/v1`, not `main`. The live site stays as it is.
- With Supabase set up, only signed-in users can analyse. Without it, analysis
  works on your own computer but not on the live site.
- Sign-in is email and password.
- Approved packages: `@supabase/supabase-js`, `typescript` and its type packages,
  `pdfjs-dist`, `mammoth`, `@electric-sql/pglite`. Not `vitest` or `@supabase/ssr`.
- Real model spend of up to $2 in total, for the smoke run, the evaluation and
  the landing page sample.
- Privacy policy and terms leave out the operator's name and contact for now.

## Decisions made in your absence

| Decision | Reason |
|---|---|
| Tests run on Node's built-in runner | No test package was approved, and this needs none |
| Sign-in uses the Supabase client in the browser and sends its token to the server | `@supabase/ssr` was not approved |
| Tests use a stub model that returns scripted replies | That line of your instructions was cut off ("a stub that re"). This is what the spec asks for |
| Node 26 LTS installed in `~/.local/node`; shell settings not changed | You approved the install. Add it to your PATH as shown below |
| A ticket that only lacks Supabase, a deployment or a person is marked `ready-for-human`, and tickets after it go ahead | The code is there to build on, but it is not proven, so it is not called done |
| TypeScript 6.0.3, not 7 | Next 16.5.1's build needs an interface that 7 removed |
| Email links work on a different device from the one that asked for them | People sign up on a laptop and open email on a phone |
| New passwords need 8 characters, checked in the browser | Supabase has to enforce it too. See the setup steps |
| Signing out affects only the current browser | Least surprising |
| Form errors are in ordinary ink, not red | `DESIGN.md` keeps red for High flags |
| The secondary button, form fields and notice box are new | `DESIGN.md` had none. They use its colours and spacing |
| A quote may differ from the document only in spacing and line breaks; what is shown is always the document's own text | PDFs break lines inside sentences. Every other character must match |
| A fragment of a sentence is dropped, as is a list item quoted without its lead-in | Alone it can say the opposite of the full sentence |
| A PDF with any picture-only page is rejected, with the page number. This includes a scanned signature page | Its terms would go unread and the result would look complete |
| A sentence interrupted by a page header or footer usually loses its flag | The text is never cleaned up, so the sentence is not there word for word. The user is told something was left out |
| Documents over 60,000 characters (about 20 pages) are refused, with a message | On longer ones the model finished normally but left risks out without saying so. 28 of 88 were found in one 93,000-character test |
| Every request carries `data_collection: deny` and `zdr: true` (zero data retention) | PRD.md requires the no-keeping, no-training settings. Fireworks serves your model with both on |
| Product copy still does not say the provider keeps nothing | You have to confirm the account settings first |
| Temperature is 0 | The model has to copy sentences exactly |
| The server sets the severity of any flag under a listed check. The model sets it only for risks outside the list | The fixed checks must always be High, whatever the model says |
| If the model itself marks an entry as costing the freelancer nothing, a Low one is discarded without a message. A High or Medium one counts as a dropped serious claim | PRD.md flags only what could cost money, work or income. A serious one must never disappear quietly |
| The result says Redline can miss things and can misread a sentence | Both were seen in testing |
| A note that doesn't fit beside its tab opens under its paragraph, not under the whole sheet as `DESIGN.md` says | A real contract is many screens long, so the note would be far from its sentence |
| The summary is a second model call beside the flags. If either fails, the whole analysis is an error | It was faster, and one reply could run out of room on a long contract |
| New server check: a summary point with a date, amount or other number missing from its own sentences is dropped | The model gave start dates its quoted sentence did not contain. In testing this dropped nothing wrongly |
| That number check does not apply to flags | Dropping a true High flag because a number was worded differently does more harm |
| The summary shows three points, with a button for the rest | Showing all ten pushed the flags far down the page |
| Counter-offers are a third model call, made after the source check | None is ever written for a dropped flag, and the flags call stays short enough for long contracts. It adds about 3 seconds |
| If a flag has no usable counter-offer after a second try, the whole analysis is an error | The other choices were to hide a risk or show a flag without wording. The cost is that a repeated failure blocks the result |
| Temporary browser profiles and downloads this build made were deleted partway through | The disk had reached zero free space. Nothing of yours was touched |
| If one part of an answer fails its check, the whole answer is withheld and reported as unbacked | What was left could read as the complete answer |
| An answer claiming the contract says nothing about something is withheld | No sentence can prove that something is missing. It is caught by word patterns, so unusual phrasing could slip through |
| Questions are limited to 500 characters, and each is answered without knowledge of earlier ones | Smallest version that meets the ticket. Follow-up questions have to be asked in full |
| PDFs from a scanner with hidden recognised text are refused | The text may be misread, and CLAUDE.md rules that out |
| Automatic clause numbers in Word files show as a bullet | Word doesn't store the numbers as text. A wrong number would be worse than none. A list piece also needs a mark so it can't pass as a full sentence |
| If the Word reader loses any text, the file is refused with advice to save it as a PDF | A clause that goes missing quietly would make the result look complete |
| The reader is told about tracked changes, footnotes, hidden text, pictures and comments in a file | What Redline read may differ from what they see |
| Text that is clearly not English is refused | PRD.md says English only |
| File limits are 25 MB, 500 PDF pages and 10 MB of unpacked Word text | A huge or hostile file could freeze the browser tab |
| The npm download cache was cleared | It was created by this build, and the disk is nearly full |
| A person can have 30 red lines of up to 200 characters, with no duplicates | Enough for any real list, and it keeps the request to the model a sensible size. The database enforces it |
| Editing a starter red line makes it the person's own, at Medium. The screen says so first | In new words it may no longer mean what its severity was chosen for |
| Starter red lines are added the first time a list is read, not at sign-up | A fault there can't stop someone creating an account |
| If the saved red lines can't be loaded, the analysis stops before any model call | Using the starter list instead would quietly check for the wrong things |
| A flag that matches several red lines lists them all and takes the worst severity | In testing, a person's own red line pulled a High non-compete down to Medium |
| A result lists every check that was run, whether or not it found anything | The list may have changed since, and the reader should see what was checked |
| A saved result can't be changed, only deleted | It is a record of what was found in that text. The database refuses any change |
| A saved document is checked again each time it is opened. If any claim no longer matches the text, none of the result is shown | Part of a result could pass for a complete one |
| A library holds up to 200 documents | It stops a runaway script filling the database, and is far more than a freelancer needs |
| Questions and their answers are not saved with a document | The ticket lists what is saved and they are not on it. The screen says so |
| If a session expires, the unsaved result comes back when the same person signs in again in that tab | It is held in memory only. Nothing is written to browser storage |
| The evaluation agreements were written by an agent that was not allowed to see the analysis code, the prompts or the known failures | Otherwise the test would be shaped around what the product already does well |
| Keys also list flags a fair reader could raise, and clauses that must not be High | A real find should not count as a mistake, and a false High has to be caught |
| Nothing in the analysis was changed after the evaluation failed two rows | Tuning on these 20 and scoring the same 20 again would prove nothing. Fixes need a fresh set of agreements to be measured on |
| Rows that need human judgement say so, with an AI's reading beside them marked provisional | An AI passing its own kind of work is not evidence |
| The privacy policy names OpenRouter, Fireworks AI, Supabase and Vercel | The code sends text to the first two and the others run the site, so people should know who they are |
| The policy says Redline has no button for deleting an account | None was listed to build, and leaving it out would let people assume there is one |
| The terms say what went wrong in testing, including missed risks and mild clauses ranked High | The evaluation showed it, and people decide whether to sign using this |
| The two pages set no governing law, liability limit, age limit or privacy rights | A qualified person has to decide those |
| The landing page is now a Next page with the same design, drawn from a stored result | The page and the sample can't drift apart. Altering a stored sentence fails the tests and the build |
| The sample is the first result the real analysis gave, unedited | Choosing a better one would misrepresent the product. It probably missed one risk: clause 3.1 gives ownership without mentioning payment. The page says a check that flagged nothing could still have missed something |
| The page says what Redline gets wrong in testing | The evaluation showed it |
| The summary is left off the sample, and the page says it is only part of the result | The existing design has no place for it |
| A quote that is only a piece of a sentence is read again, as the whole sentence, in one more model call | Accepting the piece could show a claim its sentence contradicts. Dropping it hid a real ban. The extra call is made only when it's needed |
| A clause the model files as a non-compete, but which bars no other work, is ranked by the model | Non-competes are always High, which is too much for a clause such as not reselling a finished mascot |

## Setup steps and things to settle

- Supabase: turn on email confirmation, set the minimum password length to 8,
  allow `/sign-in` and `/reset-password` on the live address as redirect URLs.
- Vercel: keep "Automatically expose System Environment Variables" on. If
  `VERCEL` is missing while Supabase is absent, the server takes the site for a
  local copy and lets anyone analyse.
- Redeploy after changing the Supabase variables: pages read them at build time.
- OpenRouter account, to check by hand: https://openrouter.ai/settings/privacy
  (choose "ZDR only", turn off providers that train on data), input and output
  logging off at https://openrouter.ai/workspaces/default/observability, and
  "OpenRouter Use of Inputs/Outputs" off at
  https://openrouter.ai/workspaces/default/settings.
- Vercel: Stop in the app may not cancel the provider call there unless
  `vercel.json` sets `supportsCancellation` for the route. Untested.
- Free up disk space on the Mac. It reached zero during the build and had under
  300 MB free on 13 December. `npm ci` needs about 1 GB. It ran cleanly on
  17 December with 2.2 GB free.
- Run the two files in `supabase/migrations/` in date order: red lines first.
- Supabase backups can hold a deleted document until the backup expires. Check
  your plan's backup period.
- Signing out in one tab closes an unsaved result in another without a warning.
- Answer keys need a lawyer or very experienced freelancer. Start with agreements
  15, 10, 03, 14, 06, 13 and 08, where the judgement is closest. The same agent
  wrote the agreements and the keys, so it may have missed the same thing in both.
- The evaluation agreements are up to 16,700 characters, so they don't test long
  contracts.
- Privacy and terms: add your name and contact under `LastUpdated` in
  `app/(legal)/privacy/page.tsx` and `app/(legal)/terms/page.tsx`. Have someone
  qualified check both, and decide governing law, liability, age limit, privacy
  rights and legal basis, how long data is kept, transfers abroad, and whether
  sign-up needs people to agree to the terms.
- The privacy policy says there are no analytics, so keep Vercel Analytics off.
- Decide whether people need a way to delete their account. There is none.

## Evaluation: two pass marks missed

Full results are in `evaluation/RESULTS.md`. One run, 12 December 2026.

| Test | Target | Result |
|---|---|---|
| Sources word for word | 100% | Pass, 789 of 789 |
| Unlimited liability and earlier work flagged High, 3 runs each | 100% | Pass, 45 of 45 |
| Other planted risks flagged | 80% | Pass, 40 of 42 |
| Slow payment ranked above those two | Never | Pass |
| **Reasonable agreements with no High flag** | All | **Fail, 3 of 5** |
| **Unanswerable questions get "it does not say"** | All | **Fail, 74 of 77** |
| Flag reads its sentence correctly | 90% | Needs a person. An AI's strict reading: 89% |
| Flag says the opposite of its sentence | None | Needs a person. An AI's reading: 1 of 266 |
| Counter-offer invents something | None | Needs a person. An AI's reading: none |

Faults it found. The first two were worked on afterwards, on 17 December, and the rest
are not fixed:

1. Any clause the model labels a non-compete becomes High, however mild it is. This
   caused both false High flags. **Mostly fixed.** It now has to make the person refuse
   a customer or a kind of job. One false High remains in the five reasonable agreements.
2. A one-year work ban was dropped in all three runs, because the model left out the
   sentence's opening words. The person is told something serious was left out, but
   not which clause. **Fixed**, in every run measured.
3. One flag says the freelancer isn't paid for changes the client asks for. Its
   sentence says the client pays.
4. One renewal clause was missed with no sign to the person.
5. Two unanswerable questions were answered. One answer claimed the contract was
   silent, and the guard against that missed it.
6. The number check dropped true claims: "ninety-second" against "ninety seconds", and
   an answer that repeated "thirteenth" from the question.
7. One false "serious flag left out" warning.
8. One counter-offer lengthened the freelancer's own notice period.

The fixes were measured on 12 new agreements whose keys were committed first. Real bans
shown went from 12 of 18 to 18 of 18, and reasonable runs with a High flag from 5 of 18
to 1 of 18. The table above is the first evaluation and has not been changed. The pass
mark for reasonable agreements is still missed. `evaluation/follow-up/RESULTS.md` has
the details, including two things that got slightly worse.

## Known weaknesses in the analysis

- **A claim can say something its sentence does not.** The source check proves the
  sentence is in the document, not that it was read correctly. Seen in testing: a
  flag on the notice clause also mentioned the exit fee from another clause.
- **The model can miss risks without any sign.** Seen mostly on long documents
  with repeated parts, once in five runs even at 34,000 characters.
- **A counter-offer for a misread flag can be bad advice.** In testing, "extra
  revisions are paid at an hourly rate" was sometimes flagged as a Low risk,
  though that money goes to the freelancer, and the suggested wording would have
  left them worse off.
- **The clean contract once got a false High** (an earlier-work licence clause) in
  about 10 runs of ticket 07's testing.
- **Answers can stretch their sentence.** "Can I work for other design clients?"
  can open with "You may work for other clients, but", though the sentence only
  bans rivals. The sentence is always shown.
- **Files it can misjudge.** A scan whose recognised text is visible gets a warning,
  not a refusal. A PDF page whose words are drawn as shapes counts as blank.
  Word files need Safari 16.4 or later; older browsers wrongly say "damaged".

## Model spend (limit $2)

About $0.61 in total.

- Ticket 03: $0.08
- Ticket 04: $0.02
- Ticket 06: $0.10
- Ticket 07: $0.05
- Ticket 08: $0.08
- Ticket 09: one run, about $0.01 (estimated)
- Ticket 05: about $0.04 (estimated, possibly slightly over)
- Ticket 10: under $0.01 (estimated)
- Ticket 12: $0.08 (reported by OpenRouter)
- Ticket 13: under $0.01, one run
- Final smoke run: $0.009, two runs
- The two fixes on 17 December: about $0.11 (reported by OpenRouter, rounded up)
