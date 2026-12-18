# 14: Privacy policy and terms of use

**What to build:** Two public pages, a privacy policy and terms of use, reachable without signing in and linked from the landing page and sign-up. They describe only what Redline actually does: the file is read in the browser and never stored; the extracted text is sent to an AI provider for analysis; text is stored only when the user clicks "Save to library", and deleting removes it; red lines and saved documents belong to one user. Redline is free.

**Blocked by:** 01

**Status:** ready-for-human

**Needs from the user before it can finish:**
- Confirmation that the OpenRouter settings stopping retention and training are on (decided in PRD.md "Check before building"). Until then, the policy says only: the file stays in the browser, the text is sent to an AI provider for analysis, and nothing is stored unless the user clicks save. Once confirmed, it may say "The AI provider doesn't keep or train on your contract."
- Who operates Redline and a contact address, to name in both pages.
- Someone qualified to check both pages before launch. Drafted text is not legal advice.

- [x] Both pages are reachable signed out, and linked from the landing page and sign-up
- [x] Every statement matches what the code does; nothing is promised that the build does not enforce
- [x] The terms say Redline does not give legal advice and that a checkable claim is not a guarantee it is correct
- [x] Copy goes through the humanizer skill before commit
- [ ] Checked by someone qualified before launch

## Comments

Both pages are live in the build and linked from the landing page, sign-up and Account. Open: the operator's name and contact, confirmation of the provider's and host's settings, and a check by someone qualified.
