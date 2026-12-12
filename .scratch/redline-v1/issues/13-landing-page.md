# 13: Public landing page with a sample analysis

**What to build:** A public page at the site root that a visitor can open without signing in. It explains what Redline does, shows a read-only sample analysis of an invented freelance agreement, and links to create an account, sign in, the privacy policy and the terms. A signed-in user who opens the site root goes to the app instead. It exists because Redline is deployed on the web for real users to find and try.

**Blocked by:** 01, 03, 14 (the sample needs the real analysis from 03; the page links to the pages from 14)

**Status:** ready-for-human

**Needs from the user before it can start:** the open questions below, and a typeface and logo (being designed with the impeccable skill). Copy goes through the humanizer skill before commit (CLAUDE.md).

- [x] A signed-out visitor can open the page (spec stories 45 to 48)
- [x] A signed-in user who opens the site root is taken to the app, and can still reach the landing page from a link
- [x] The page links to create an account, sign in, the privacy policy and the terms
- [x] The sample is an invented freelance agreement, analysed once by the real analysis; every claim in it shows its source sentence and passed the source check
- [x] Visitors cannot upload or ask questions, and no model call is made for them
- [x] The page says Redline is free
- [x] Every statement on the page matches PRD.md "What the first version does"; nothing outside it is claimed
- [x] No testimonial, usage figure, accuracy claim or competitor comparison appears
- [x] Leases and other document types are not mentioned
- [x] Checked by hand on a laptop and a phone screen, against WCAG 2.2 AA

## What the page says about the AI provider

Decided (PRD.md "Check before building"). Until someone has checked that the OpenRouter settings are on, the page says only: the file stays in the browser, the text is sent to an AI provider for analysis, and nothing is stored unless the user clicks save. Once checked, it may also say "The AI provider doesn't keep or train on your contract."

- [ ] The provider sentence appears only after the OpenRouter settings are confirmed on

## Comments

Built, with a sample from one real run. Phone means an emulated phone screen. Open: the provider sentence, which waits for someone to confirm the OpenRouter settings. Signed-in redirects were tried against a local stand-in, not a real Supabase project.
