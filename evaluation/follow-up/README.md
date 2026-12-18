# Follow-up set

Twelve short invented agreements, written on 17 December 2026 to measure two fixes
to the analysis. The main evaluation found that:

- a real ban on other work was dropped when the model quoted only part of its sentence
- mild clauses labelled as a non-compete were ranked High

Agreements 01 to 06 have real bans, most of them behind a long opening. 07 to 12 are
reasonable and have clauses that could be mistaken for a ban. In 09, part of one
sentence says the opposite of the whole.

The agreements and keys were committed before either fix was written and before any
model read them. Claude wrote them knowing both faults and having read the prompts, so
they test these two faults and nothing wider. No expert has checked the keys. The keys
use the same format as the main set, without questions.

Each agreement is analysed three times:

```
npm run evaluate -- --follow-up before --spend 0.15
npm run evaluate -- --follow-up before --report
```

The word after `--follow-up` names the folder under `results/`.
