# 03: Connect the real model through OpenRouter

**What to build:** The same upload now runs against a real model through OpenRouter, with the provider settings that stop it keeping or training on the text. The user sees that analysis is in progress, and is told plainly if the document is too long to analyse in full, so a partial analysis is never mistaken for a complete one.

**Blocked by:** 02

**Status:** ready-for-human

**Needs from the user before it can finish:** the OpenRouter key, the choice of model, and confirmation of which OpenRouter settings prevent retention and training (PRD "Check before building", ADR 0007).

- [ ] An invented PDF produces a real analysis end to end on the deployed site
- [x] The OpenRouter key is server-side only: never sent to the browser, never prefixed `NEXT_PUBLIC_`
- [x] The confirmed no-retention, no-training settings are applied on every request
- [x] A progress state shows while analysis runs (story 14)
- [x] A document too long to analyse in full gets a clear message instead of a partial result (story 13)
- [x] The scripted-model test suite from 02 still passes unchanged

## Comments

Runs against the real model locally, privacy settings on. The first criterion needs a deployed site with Supabase and the OpenRouter key set.
