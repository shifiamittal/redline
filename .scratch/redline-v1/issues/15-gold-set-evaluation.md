# 15: Measure recall, groundedness and clean documents on an outside gold set

**What to build:** A third set in the existing evaluation, run with `npm run eval`: the nine documents in `evaluation/gold-set/`, through the same analysis as `npm run smoke`. It reports the numbers in the brief's "How we measure it". No app code, prompt or model setting changes.

**Blocked by:** 12

**Status:** ready-for-agent

- [ ] The gold set is copied unchanged, and a test without the network checks that every sentence in its keys is in its document exactly once
- [ ] The gold set's types are mapped to Redline's checks in evaluation/README.md, and the types left out are never counted as misses
- [ ] A clause is found when a flag shown quotes a sentence overlapping it, and the right type is counted separately
- [ ] Recall is split by the characters a model tends to retype
- [ ] A document with no result is left out of every count, and the report says how many were
- [ ] Every rate is shown as a count and a percentage
- [ ] Each run is saved in eval-runs/ as .txt and .json, with every flag
- [ ] One run with the real model is saved

## Comments
