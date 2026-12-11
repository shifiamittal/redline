# 08: Question box

**What to build:** The user types a question about the document and gets an answer drawn only from it, with the source sentence shown. The answer goes through the same source check. When the document does not answer, the user is told "the document does not answer this" instead of a guess. If an answer fails the source check, the user is told Redline could not back an answer with a sentence, not that the document is silent.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] A question returns an answer with its source sentence (stories 31, 32)
- [ ] An unanswerable question returns "the document does not answer this" (story 33)
- [ ] An answer with a missing or altered quote never reaches the browser
- [ ] A failed-check answer is reported as unbacked, distinct from "does not answer"
- [ ] Covered by scripted-model analysis tests
