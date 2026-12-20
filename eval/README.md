# Measuring Redline

`npm run eval` measures Redline on every set of test documents, in the same way for each. [PRD.md](../PRD.md), under "How we measure it", defines the measures:

- Recall: how many of the planted risky clauses Redline flagged.
- Groundedness: how many of the model's flags quote the document character for character.
- Clean documents: how many flags come back on documents with nothing planted.

[REPORT.md](REPORT.md) has the latest results and what they mean.

## Run it

| Command | What it does |
|---|---|
| `npm run eval -- --saved` | Measures the newest saved run of every set. It costs nothing and writes nothing |
| `npm run eval` | Runs every set through the real model. Costs about five cents |
| `npm run eval -- freelance` | Runs one set. You can name more than one |
| `npm run eval -- --saved freelance` | Measures the newest saved run of one set |

A live run needs `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` in `.env.local`. It reads each document once and saves the result in `eval-runs/`, as a `.txt` to read and a `.json` with every flag. It never writes over an earlier run.

The report lists each set's counts, the clauses it missed and every flag shown. A table at the end puts the sets side by side.

`--saved` also finds runs made by `npm run evaluate`, and uses the first run of each document.

## The sets

| Name | Documents | What it is for |
|---|---|---|
| `freelance` | 20 | Decides whether Redline is good enough |
| `other-documents` | 9 | Checks other things people might upload, such as a phone plan |
| `follow-up` | 12 | Short agreements written to test two fixes |

All of them are invented, and a model wrote them. Don't add real contracts, because this repository is public.

## Add a set

1. Make a folder with a `.txt` file for each document and a `.json` answer key with the same name. [evaluation/README.md](../evaluation/README.md#key-format) describes the key. A document with nothing in `planted` is a clean one.
2. Add an entry to `SETS` in `scripts/evaluation/sets.ts`, with a name, the folder and `readAgreementSet`.
3. Run `npm test`. It checks that every planted sentence is in its document, and that the set has both clean and planted documents.
4. Run `npm run eval -- your-set-name`.

A planted risk whose type starts with `Other:` is out of scope, so it never counts as a miss.

## The brief's targets

`npm run evaluate` is a separate command for the 11 targets in `PRD.md`. It also asks questions about the freelance agreements and reads some of them three times. [evaluation/README.md](../evaluation/README.md#running-it) explains it.

## Hand labels

The measures above don't say whether a flag was worth showing. For that, a person reads flags and marks each one PASS or FAIL:

```
npm run label -- set-3
```

[labels/README.md](labels/README.md) explains the rule and how the flags were picked.

## Checking what Redline says

Three of the brief's targets need a person to read what Redline wrote about a clause, and the hand labels don't cover that. This page shows eight flags and asks three questions about each:

```
npm run review
```

The questions are whether Redline describes the sentence correctly, whether its suggested wording treats something made up as already agreed, and whether the flag is worth a warning. Answers are saved in `review/answers.json`.

The eight come from the first run of each freelance agreement in `evaluation/again/full-check-1/`. `review/pick.ts` sorted all 111 flags by a hash and kept the first from each of eight agreements, so nobody's opinion of a flag affected the choice. Eight is a small sample, so report counts and not a pass or a fail against the brief's 90% target.

## The judge

The judge is a second model that marks flags with the rule in [judge/rubric.md](judge/rubric.md). We compare it with the hand labels to see whether it can be trusted. There is no command for it yet. To run it by hand:

1. Write a prompt with the rubric and, for each flag, its number, clause type, severity, quotes and paragraph. Leave out the labels, the notes and the answer key. Call the documents "Document 1" and so on, because some file names give the answer away.
2. Ask for a JSON array of `number`, `verdict` and `reason`, and say that there is no expected number of passes or fails.
3. Run it from an empty folder, so it can't see this project:

   ```
   claude -p --model claude-opus-5-5 --safe-mode --tools "" --strict-mcp-config --disable-slash-commands --no-session-persistence --system-prompt "You are a judge. Follow the user's rubric exactly." --output-format json < prompt.txt
   ```

4. Save the verdicts as a new file in `judge/`, with the rubric that was used. Never write over an earlier run.

Report two counts: how many of the flags the person passed the judge also passed, and how many they failed it also failed. A single agreement figure hides a judge that always says PASS.
