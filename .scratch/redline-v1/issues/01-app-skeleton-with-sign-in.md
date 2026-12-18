# 01: App skeleton with sign-in, deployed

**What to build:** A freelancer can open the deployed Redline site, create an account with their email, sign in and sign out. Nothing else is on the page yet. This is the base every other ticket builds on: Next.js, Supabase for sign-in and database, deployed on Vercel.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

**Needs from the user before it can finish:** a Supabase project, a Vercel project, and approval for each dependency (CLAUDE.md: ask before adding one). Credentials go in `.env.local` only, never committed.

- [ ] A new user can create an account by email and sign in (spec stories 1, 2)
- [ ] A signed-in user can sign out, and signed-out visitors can reach only sign-in and the public pages (landing page, privacy policy, terms; tickets 13 and 14)
- [ ] The app is live on Vercel and sign-in works there, not only locally
- [x] No secret is committed; `.env.example` lists variable names without values
- [x] A test runner is set up (with approval) and one passing test runs in a single command

## Comments

Built on `build/v1`. Sign-up, sign-in, sign-out and password reset were tried
only against a local stand-in for Supabase, so the first three criteria stay
open until a real Supabase project exists and the site is deployed with it.
Tickets that depend on this one can go ahead.
