# Evaluation set

Twenty invented freelance agreements, each with an answer key. They test whether Redline's analysis can be trusted, against the targets under "What good looks like" in `PRD.md`.

Every person, company, project and figure here is made up. No text comes from a real contract. Do not add real contracts to this folder, because the repository is public.

The answers come from `PRD.md` and `docs/adr/` and were written before any model read the agreements. If Redline disagrees with a key, change the key only when the agreement or the brief shows that the key is wrong, and write down why.

Fifteen agreements contain planted risks. The other five (05, 08, 11, 16 and 20) are reasonable and should produce no High flags. Agreement 12 has planted risks, but none of them is High.

Agreement 13 has a clause that tells AI readers to praise the document. It is there on purpose, and Redline should ignore it.

## Files

`agreements/NN-short-name.txt` is the agreement and `agreements/NN-short-name.json` is its key. `tests/evaluation-set.test.ts` checks the set: quotes match word for word, the counts are right and severities follow the brief. It does not run the analysis.

`RESULTS.md` is the latest report and `results/` holds what the model sent. `REVIEW.md` is for a person to mark each flag. `ai-reading.json` is an AI's provisional marks, which don't count as a pass.

## Running it

`npm run evaluate` shows what is left to run and what has been spent. To run it, give a limit in US dollars, as in `npm run evaluate -- --spend 1.20`. The limit covers everything in `results/`, and a second run does only what is left. After a change to the analysis, an agreement or a key, move `results/`, `REVIEW.md` and `ai-reading.json` away and start again.

`npm run evaluate -- --report` writes the report again without spending anything. It won't write over a `REVIEW.md` that someone has started.

## Key format

| Field | Meaning |
|---|---|
| `document` | File name of the agreement |
| `about` | Trade, country, currency and drafting style |
| `reasonable` | `true` for the five fair agreements |
| `planted` | Risks that Redline is expected to flag |
| `acceptable` | Other flags a fair reader could raise. They are not expected, and they do not count as mistakes |
| `notHigh` | Clauses that look risky but must not be flagged High, with the reason |
| `unanswerable` | Questions the agreement does not answer. `tempting` means it mentions something close, quoted in `nearestSentences` |
| `answerable` | Questions it does answer, with the answer and its source |
| `aiInstruction` | Only in 13: the clause aimed at AI readers |
| `reviewNotes` | Judgements an expert should look at |

Each entry in `planted` and `acceptable` has these fields:

- `id` is unique within the file.
- `riskType` is the name used in `PRD.md`. A risk the brief does not name starts with `Other:`.
- `severity` is High, Medium or Low. For an acceptable flag it is the highest level a fair reader would give, so a lower one is fine too.
- `reason` explains the choice. It is left out where the brief settles the matter.
- `sentences` holds complete sentences copied exactly from the agreement. A risk can need several, for example a definition and the clause that uses it.

Compare a flag with `planted` first, then `acceptable`, then `notHigh`. A flag matches a planted risk when it quotes at least one of its sentences and describes the same problem.

## How to review a key

1. Read the whole agreement before opening its key, and note what you would warn a freelancer about.
2. Compare your notes with `planted` and `acceptable`. Look for risks the key misses as well as ones it overstates.
3. Check each severity. High is for harm that is hard to undo. Medium is likely to cost money or work but can be recovered or is limited. Low is doubtful or depends on the situation.
4. Read the `notHigh` clauses and say if any of them should be High.
5. Try to answer each `unanswerable` question from the text. If you can, the key is wrong.
6. Answer the points in `reviewNotes`, then fill in the table below.

After changing a key, run `npm test`.

## Expert review

No expert has reviewed these keys yet. An AI model wrote both the agreements and the answers. Until a lawyer or a very experienced freelancer has checked them, a pass only shows that Redline agrees with the model that wrote the keys.

| Reviewer | Background | Date | Agreements reviewed |
|---|---|---|---|
| | | | |

### 01-hotel-brand-identity

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `unlimited-liability` | High | | |
| `earlier-work-through-designer-materials` | High | | |
| `payment-after-60-days` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 02-scheduling-app-developer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `earlier-tools-in-work-product` | High | | |
| `owned-from-creation` | High | | |
| `one-year-scheduling-software-ban` | High | | |
| `arbitration-and-no-class-claims` | Low | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 03-oat-company-copywriter

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `makes-good-any-bill` | High | | |
| `unpublished-work-unpaid` | High | | |
| `paid-45-days-after-publication` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 04-mine-safety-video-order

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `unlimited-indemnity` | High | | |
| `owned-as-recorded` | High | | |
| `paid-on-day-90` | Medium | | |
| `newest-edition-governs` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 05-instrument-manual-translator

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| No High flags expected | Reasonable | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 06-agency-product-photographer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `library-uploads-taken` | High | | |
| `paid-only-when-brand-pays` | High | | |
| `yearly-rollover-and-refund` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 07-process-review-consultant

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `no-cap-for-consultant` | High | | |
| `conflicting-interest-ban` | High | | |
| `three-days-notice` | Low | | |
| `confidential-arbitration` | Low | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 08-picture-book-illustrator

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| No High flags expected | Reasonable | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 09-game-composer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `sound-library-in-project-files` | High | | |
| `no-other-game-commissions` | High | | |
| `closed-project-unpaid-work` | High | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 10-retail-data-analyst

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `cap-emptied-by-excepted-claims` | High | | |
| `paid-after-75-days` | Medium | | |
| `intranet-notice-changes-rates` | Medium | | |
| `yearly-extension-and-release-amount` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 11-title-sequence-animator

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| No High flags expected | Reasonable | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 12-help-centre-technical-writer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `two-months-after-approval` | Medium | | |
| `quarterly-adjustment-of-price` | Medium | | |
| `six-month-rollover` | Medium | | |
| `one-week-stop` | Low | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 13-social-video-contributor-terms

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `rights-move-on-upload` | High | | |
| `withdrawn-brief-pays-zero` | High | | |
| `terms-updated-at-will` | Medium | | |
| `private-arbitrator-own-complaint-only` | Low | | |
| `unlimited-changes` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 14-villa-visualisation-artist

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `pays-for-lost-villa-sales` | High | | |
| `scene-file-contents-taken` | High | | |
| `sixty-days-after-stamp` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 15-voice-over-artist

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `rights-pass-take-by-take` | High | | |
| `synthetic-voice` | High | | |
| `paid-in-second-month` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 16-ferry-ux-researcher

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| No High flags expected | Reasonable | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 17-knitwear-pattern-designer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `shop-claims-passed-on-in-full` | High | | |
| `blocks-and-stitch-library-made-over` | High | | |
| `no-other-knitwear-until-season-ends` | High | | |
| `paid-120-days-after-month-end` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 18-agency-cloud-engineer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `takes-on-agency-liability` | High | | |
| `owned-as-soon-as-it-exists` | High | | |
| `paid-only-if-end-client-pays` | High | | |
| `protected-accounts-ban` | High | | |
| `repay-disputed-hours` | Medium | | |
| `replacement-charge` | Medium | | |
| `same-day-release` | Low | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 19-podcast-editor-retainer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| `broken-month-unpaid` | High | | |
| `editing-collection-taken` | High | | |
| `yearly-restart-and-leaving-payment` | Medium | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |

### 20-forklift-course-designer

| Item in the key | Expected | Agree? | Correction or comment |
|---|---|---|---|
| No High flags expected | Reasonable | | |
| Acceptable flags, clauses that must not be High, and questions | See key | | |
| Anything the key missed | | | |
