# Hand labels for ten flags

A person reads ten flags from one eval run and marks each one PASS or FAIL.

## The rule

PASS if the quoted sentence really is the kind of clause the flag names and really costs the reader something. Otherwise FAIL.

This is the rule for the first and second ten. The third ten use a newer one, described below.

## Open the page

```
npm run label
```

It prints the address, which is `http://127.0.0.1:4317/` unless that port is taken. Then it uses the next free one. Stop it with Ctrl+C. It picks up where you left off next time.

## Where the flags came from

The run is `eval-runs/2026-12-19T14-45-44Z.json`. `flags.json` holds the ten, with quotes copied from that file and paragraphs copied from the documents in `evaluation/other-documents/`.

## How they were picked

Only flags the reader would be shown were considered, and only if every quoted sentence is in its document character for character. The order was:

1. Flags that matched no planted clause, including any on the clean documents.
2. Flags that matched a planted clause but named a different clause type. As in the eval, this counts only the planted types that `PRD.md` says Redline flags.
3. Flags from the most severe band down, from as many documents as possible.

The first two groups held more than ten, so the third wasn't used. The two were pooled and sorted by the SHA-256 hash of each flag's document, clause type and quotes, joined by line breaks. Each document gave its first flag in that order, and the next flags in the order filled the places left. The hash keeps anyone's opinion of a flag out of the choice.

The ten are sorted by document, then by where the first quote appears. The page and `flags.json` don't say which group a flag came from.

## What is saved

`labels.json` is written each time a label or note changes. If a label is changed, the old one stays under `previous` with the time of the change. `changesOfMind` counts those.

The browser keeps a copy too, and sends it back when the page opens. So deleting `labels.json` doesn't clear the labels: to start over, clear this site's data in the browser as well, with the server stopped.

Labels belong to the ten flags they were made on. If `flags.json` changes, the server won't start until the old `labels.json` is moved away.

## The second ten

```
npm run label -- set-2
```

These come from the first run of each of the twenty freelance agreements, in `evaluation/again/full-check-1/`. The flags and labels are in `set-2/`, so the first ten stay as they were.

They were picked by the same order and hash as the first ten. The first two groups held 51 flags from 16 agreements, so each of the ten is from a different agreement.

Label all ten before running the judge on them. Two labels in the first set were changed after reading the judge's reasons, so that set can't fully test it.

## The third ten

```
npm run label -- set-3
```

The rule changed after the second ten. A Low flag now passes if the sentence costs the reader something, or puts a duty or limit on them that they should know about before signing. A Medium or High flag still has to cost the reader something. The clause type must be right in both cases. The page shows the new rule for this set, and `eval/judge/rubric.md` gives it in full.

The earlier labels were made under the old rule, so don't use them to test a judge on this one.

These come from the same run as the second ten, leaving out any flag that shares a sentence with them. The order is the same hash. Each flag is from a different agreement, and they were taken in these groups:

1. One with a named clause type that the answer key didn't plant.
2. Three Medium `other` flags that the key didn't plant.
3. Three Low `other` flags that the key didn't plant.
4. Three that match a planted clause of the same type, each a different named type.

The groups were set before the flags were read. They make sure the ten include named types and more than one severity, so the counts don't say how often Redline is right overall.

Label all ten before running the judge on them.
