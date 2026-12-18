# 06: Plain-English summary with source sentences

**What to build:** After analysis, the user sees a short plain-English summary of what they are agreeing to. Each summary point shows its source sentence and goes through the same source check as flags: a point without a sentence found word for word is dropped. Legal terms are avoided or explained in everyday words.

**Blocked by:** 02

**Status:** ready-for-human

- [x] Summary points appear, each with its source sentence (stories 15, 16)
- [x] A summary point with a missing or altered quote never reaches the browser (scripted-model test)
- [x] Legal terms are avoided or explained (story 17)
- [ ] The summary states only what the document says

## Comments

Built. Every quoted sentence is real and checked. The last criterion stays open: in 9 real runs on both fixtures, 4 of 182 points shown went slightly beyond their sentences, such as leaving out "on top of fees owed". The agent that built it did the counting, so a person should judge whether that is good enough.
