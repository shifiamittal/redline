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

## Notes to carry into the setup steps

- Supabase: turn on email confirmation, set the minimum password length to 8,
  allow `/sign-in` and `/reset-password` on the live address as redirect URLs.
- Vercel: keep "Automatically expose System Environment Variables" on. If
  `VERCEL` is missing while Supabase is absent, the server takes the site for a
  local copy and lets anyone analyse.
- Redeploy after changing the Supabase variables: pages read them at build time.
