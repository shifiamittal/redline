# 15: Measure recall, groundedness and clean documents on an outside gold set

**What to build:** A third set in the existing evaluation, run with `npm run eval`: the nine documents in `evaluation/gold-set/`, through the same analysis as `npm run smoke`. It reports the numbers in the brief's "How we measure it". No app code, prompt or model setting changes.

**Blocked by:** 12

**Status:** done

- [x] The gold set is copied unchanged, and a test without the network checks that every sentence in its keys is in its document exactly once
- [x] The gold set's types are mapped to Redline's checks in evaluation/README.md, and the types left out are never counted as misses
- [x] A clause is found when a flag shown quotes a sentence overlapping it, and the right type is counted separately
- [x] Recall is split by the characters a model tends to retype
- [x] A document with no result is left out of every count, and the report says how many were
- [x] Every rate is shown as a count and a percentage
- [x] Each run is saved in eval-runs/ as .txt and .json, with every flag
- [x] One run with the real model is saved

## Comments

First run: `eval-runs/2026-12-18T19-03-15Z.txt`, with no document left out. Recall 26/27, or 22/27 counting only the right type. Grounded 65/67. The three clean documents got 5 flags between them: 4 Low and 1 Medium.

Four of the six indemnities were shown as "other" and not as unlimited liability. The split by characters says little so far: only 3 of the 27 clauses in scope have any of them, and all 3 have ligatures.
