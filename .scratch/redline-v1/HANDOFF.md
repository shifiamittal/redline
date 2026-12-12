# Handoff: continue the unattended build

Written 12 December 2026 at 20:10 IST. The previous session hit its usage limit.
Work from this file, `build-brief.md` beside it, and `BUILD-REPORT.md` at the root.

## Where things stand

- Branch `build/v1`, pushed, clean. The last verified state is the commit before
  this one: typecheck, build and 513 tests pass.
- Done: 02, 04, 07, 08, 09. Built, waiting on a person (`ready-for-human`): 01,
  03, 06. Tickets that depend on those go ahead.
- **Next: 05.** Its agent hit the limit before writing anything. Start it fresh;
  `@electric-sql/pglite` is not installed yet.
- Then, in order: 10, 11, 12, 14, 13, then the finish steps below.
- Model spend so far is about $0.34 of the $2 limit.

## The owner's instructions for this run

The owner is away and cannot answer. Decide, write the decision and reason into
`BUILD-REPORT.md`, and keep going. The answers they gave are in that report. Do
not push to `main`.

- Act as orchestrator. Keep this context small: hand each ticket to one subagent
  (the owner asked for subagents) with a brief it can finish alone. Do not read
  whole source files here.
- One ticket at a time. Two at once only if both are unblocked, on different
  seams, and neither touches a screen.
- When an agent returns, verify here, then update the Status line, tick the
  criteria, record decisions, commit with a message that says why, and push.
- If a ticket fails, send it back once with the exact failures. If it fails twice,
  mark it blocked in the report and move to one that doesn't depend on it. Do not
  invent a way round a blocker.
- "Not done" rules and screen rules are in `build-brief.md`. Never start an
  impeccable direction round.
- Skip the code review step at the end. The owner reviews it another way.
- Stop when every ticket is done, or after being blocked twice on one ticket.

## Tools

- `.scratch/redline-v1/tools/verify.sh` runs typecheck, tests and build, prints
  the diff summary and suspicious lines, and checks that the OpenRouter key is in
  neither the repo nor the browser bundle. Allow it 400 seconds.
- `python3 .scratch/redline-v1/tools/close.py NN STATUS TICKS COMMENT ["decision|reason" ...]`
  updates a ticket and adds rows to the report. TICKS is `all` or `1,3`. Use
  status `done`, or `ready-for-human` when only Supabase, a deployment or a
  person is missing.
- Add each ticket's model spend to the end of `BUILD-REPORT.md`.

## Watch out

- **Disk: under 1 GB free.** Check `df -h` before each ticket. Delete only what
  this build created: its browser profiles and temporary files, and `~/.npm`
  (created by this build, so `npm cache clean --force` is fine).
- `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` are set in `.env.local`. There is no
  Supabase project.
- The prompts were tuned on the two fixture contracts, so good results there are
  not independent evidence.

## Brief for ticket 05 (give it to the agent with the standard reading list)

Reading list for every agent: `build-brief.md`, `CLAUDE.md`, `CONTEXT.md`,
`PRD.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/surfaces/app-shell.md`, the ADRs
the ticket touches, the ticket, and the matching parts of `spec.md`.

Existing code: `lib/analysis/red-lines.ts` (`FIXED_CHECKS`, `STARTER_RED_LINES`,
`checksInForce`; ids must be unique and not a fixed check's id or `other`; the
payment condition is keyed to id `late-payment`),
`lib/analysis/{endpoint,model-route,analyse,send-document}.ts` (the endpoint uses
the starter list for now), `lib/access.ts`, `app/components/account-provider.tsx`,
`app/app/app-frame.tsx` (`SCREENS`), `app/app/new-check.tsx`. Install only
`@electric-sql/pglite`, exact version, development only.

1. `supabase/migrations/<timestamp>_red_lines.sql`: table, constraints, row-level
   security, a policy per action for the owner only, explicit grants, nothing for
   `anon`. Runs once by hand in the Supabase SQL editor on a fresh project. The
   database enforces that a red line the user writes is Medium and that severity
   can't be forged. Decide what happens when a starter row's text is edited
   (likely: it becomes the user's own, so Medium, without the payment condition).
2. Starter rows reach each user exactly once and don't come back after being
   deleted. Must not be able to fail sign-up or make duplicates in two tabs. A
   test fails if the SQL and `STARTER_RED_LINES` differ.
3. The server reads the signed-in user's red lines itself with their token, so
   row-level security applies, and never trusts a list from the browser. If they
   can't be loaded, stop with a clear message before any model call. Never fall
   back quietly to the starter list. Without Supabase, local use takes the
   starter list and says so.
4. "My red lines" screen: severity words, add, edit, remove with a way back, the
   two fixed checks shown as always on with a reason, and the note that a red line
   only catches what is written. Empty, loading, saving, error and too-long
   states. Without Supabase: needs an account, starter list read-only.
5. A limit on the number of red lines, enforced in the database, explained on
   screen.
6. A result shows the red lines in force for that run, not the current ones.
7. Run the copy in `lib/document-messages.ts` through the humanizer skill. Ticket
   09 skipped that pass.

Tests: pglite running the real migration files, with a shim for what Supabase
provides (auth schema, `auth.uid()`, the `anon` and `authenticated` roles and
their default grants) in `tests/support`, reusable by ticket 10. Two users cannot
read, change, delete or insert as each other; `user_id` can't be reassigned.
Remove a policy in a scratch copy to prove the tests fail without it. The server's
read path uses the real Supabase client against a local HTTP server. Real model
up to $0.04: a custom red line matching a harmless clause, one matching nothing,
one containing an instruction. Check the screen at 390px and 1280px, signed in
against a local stand-in outside the repo, and with Supabase absent.

## Notes for the later tickets

- **10 Library:** `Flag.counterOffer` is required when reloading an analysis. Save
  the document's `notes` from the reader too. `<AnalysisResult>` already contains
  `<QuestionBox>`; give it a `key` per document. Validate a reloaded row, and
  don't trust it blindly. Reuse ticket 05's database test support.
- **11 Evaluation agreements:** 20 invented agreements, 5 reasonable, keys
  committed before any model run. The agent must not read the analysis prompts or
  tune to them. The expert review is missing, so it ends `ready-for-human`.
- **12 Evaluation:** separate command, not in `npm test`. Planted High clauses run
  three times. Report failures as they are. Do not tune the prompt on these 20
  and then report the same 20 as a pass. Judging whether a flag reads its
  sentence correctly needs a person.
- **14 Privacy and terms:** leave out the operator's name and contact. Do not say
  the provider doesn't keep or train on text: the owner has to confirm the
  account settings first. Ends `ready-for-human`.
- **13 Landing page:** keep the existing design. The reference with sign-in, privacy
  and terms links is `design/landing/index.html`. The sample must be a stored
  result from one real run, every sentence checked. Signed-in users opening `/`
  go to the app. `/` is a rewrite to `public/index.html` today.

## Finish steps

1. `npm run build` and `npm test` pass.
2. Run `npm run smoke` once against the real model. Record in the report what came
   back and how many flags survived the source check.
3. Finish `BUILD-REPORT.md`: tickets done and not done and why, decisions with
   reasons, everything unverified because Supabase was missing, and the exact
   commands to run first (including `export PATH="$HOME/.local/node/bin:$PATH"`).
   Run it through the humanizer skill.
4. Commit and push to `build/v1`. Delete this handoff's temporary leftovers.
