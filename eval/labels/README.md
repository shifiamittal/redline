# Hand labels for ten flags

A person reads ten flags from one eval run and marks each one PASS or FAIL.

## The rule

PASS if the quoted sentence really is the kind of clause the flag names and really costs the reader something. Otherwise FAIL.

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
