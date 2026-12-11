# 04: Severity ranking, the two fixed checks, starter red lines, and "no serious risks"

**What to build:** Flags are ranked High, Medium or Low, with hard-to-undo harm above likely but recoverable harm (ADR 0004). Unlimited liability and loss of earlier work are always checked as High and cannot be removed. The starter red lines from the brief are applied to every new user. At upload the user says whether the document is a freelance agreement; anything else is analysed the same way with a note that Redline is not tuned for it. When nothing serious is found, the user sees "We found no serious risks in what we checked" with the list of checks, never "this contract is safe" (ADR 0006).

Flag wording follows ADR 0005: say firmly what the sentence says and what that sentence does not cover, plus one line on what the risk depends on where it depends on the user's situation.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Flags show severity and are ordered High, then Medium, then Low (story 20)
- [ ] Slow payment is never ranked above loss of earlier work or unlimited liability
- [ ] The two fixed checks run whatever the red-line list contains, including an empty one (stories 22, 23)
- [ ] Starter red lines and their severities match the brief exactly (story 34)
- [ ] The freelance-agreement question is asked at upload; any other answer adds the untuned note (stories 11, 12)
- [ ] "No serious risks" appears only when analysis completed and no High or Medium flag was returned, including ones that failed the source check
- [ ] If a serious flag fails the source check, the user is told Redline could not back a result with a sentence, not that the document is fine (story 26)
- [ ] The word "safe" never describes a contract (story 27)
- [ ] All of the above covered by scripted-model analysis tests
