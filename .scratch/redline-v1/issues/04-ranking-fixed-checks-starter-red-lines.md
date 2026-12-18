# 04: Severity ranking, the two fixed checks, starter red lines, and "no serious risks"

**What to build:** Flags are ranked High, Medium or Low, with hard-to-undo harm above likely but recoverable harm (ADR 0004). Unlimited liability and loss of earlier work are always checked as High and cannot be removed. The starter red lines from the brief are applied to every new user. At upload the user says whether the document is a freelance agreement; anything else is analysed the same way with a note that Redline is not tuned for it. When nothing serious is found, the user sees "We found no serious risks in what we checked" with the list of checks, never "this contract is safe" (ADR 0006).

Flag wording follows ADR 0005: say firmly what the sentence says and what that sentence does not cover, plus one line on what the risk depends on where it depends on the user's situation.

**Blocked by:** 02

**Status:** done

- [x] Flags show severity and are ordered High, then Medium, then Low (story 20)
- [x] Slow payment is never ranked above loss of earlier work or unlimited liability
- [x] The two fixed checks run whatever the red-line list contains, including an empty one (stories 22, 23)
- [x] Starter red lines and their severities match the brief exactly (story 34)
- [x] The freelance-agreement question is asked at upload; any other answer adds the untuned note (stories 11, 12)
- [x] "No serious risks" appears only when analysis completed and no High or Medium flag was returned, including ones that failed the source check
- [x] If a serious flag fails the source check, the user is told Redline could not back a result with a sentence, not that the document is fine (story 26)
- [x] The word "safe" never describes a contract (story 27)
- [x] All of the above covered by scripted-model analysis tests

## Comments

On the two fixture contracts, three real runs each found 8 of 8 planted clauses with the right severity, and no High or Medium flag on the clean one. The prompt was tuned on those same fixtures, so ticket 12 is the independent check.
