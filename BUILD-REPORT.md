# Build report

In progress. If a run died, read each ticket's Status line and resume from the
first that is not done. Agents are briefed from
`.scratch/redline-v1/build-brief.md`.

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
