# 13: Public landing page with a sample analysis

**What to build:** A public page at the site root that a visitor can open without signing in. It explains what Redline does, shows a read-only sample analysis of an invented freelance agreement, and links to create an account, sign in, the privacy policy and the terms. A signed-in user who opens the site root goes to the app instead. It exists because Redline is deployed on the web for real users to find and try.

**Blocked by:** 01, 03, 14 (the sample needs the real analysis from 03; the page links to the pages from 14)

**Status:** needs-info

**Needs from the user before it can start:** the open questions below, and a typeface and logo (being designed with the impeccable skill). Copy goes through the humanizer skill before commit (CLAUDE.md).

- [ ] A signed-out visitor can open the page (spec stories 45 to 48)
- [ ] A signed-in user who opens the site root is taken to the app, and can still reach the landing page from a link
- [ ] The page links to create an account, sign in, the privacy policy and the terms
- [ ] The sample is an invented freelance agreement, analysed once by the real analysis; every claim in it shows its source sentence and passed the source check
- [ ] Visitors cannot upload or ask questions, and no model call is made for them
- [ ] The page says Redline is free
- [ ] Every statement on the page matches PRD.md "What the first version does"; nothing outside it is claimed
- [ ] No testimonial, usage figure, accuracy claim or competitor comparison appears
- [ ] Leases and other document types are not mentioned
- [ ] Checked by hand on a laptop and a phone screen, against WCAG 2.2 AA

## Open questions

- What the page may say about the AI provider keeping or training on the text. Depends on the OpenRouter check in PRD.md "Check before building". Until then, the page says only what is true now: the file stays in the browser, the text is sent to an AI provider, and nothing is stored unless the user saves it.
