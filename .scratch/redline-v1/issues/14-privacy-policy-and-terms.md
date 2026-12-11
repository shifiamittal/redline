# 14: Privacy policy and terms of use

**What to build:** Two public pages, a privacy policy and terms of use, reachable without signing in and linked from the landing page and sign-up. They describe only what Redline actually does: the file is read in the browser and never stored; the extracted text is sent to an AI provider for analysis; text is stored only when the user clicks "Save to library", and deleting removes it; red lines and saved documents belong to one user. Redline is free.

**Blocked by:** 01

**Status:** needs-info

**Needs from the user before it can finish:**
- The OpenRouter answer on retention and training (PRD.md "Check before building"). The policy cannot describe what the AI provider does with the text until then.
- Who operates Redline and a contact address, to name in both pages.
- Someone qualified to check both pages before launch. Drafted text is not legal advice.

- [ ] Both pages are reachable signed out, and linked from the landing page and sign-up
- [ ] Every statement matches what the code does; nothing is promised that the build does not enforce
- [ ] The terms say Redline does not give legal advice and that a checkable claim is not a guarantee it is correct
- [ ] Copy goes through the humanizer skill before commit
- [ ] Checked by someone qualified before launch
