# 0001. Every risk flag cites its source sentence

Status: accepted

## Decision

Every risk flag Redline produces must include the exact sentence from the
uploaded document that it came from. A flag whose source sentence cannot be
shown is a bug, not a formatting preference. Such a flag is not displayed.

## Alternatives

- **Free description.** The model describes each risk in its own words and
  quotes nothing. Easiest to build and reads smoothly, but nothing ties the
  claim to the text.
- **Approximate citation.** Point to a page, section or paraphrased excerpt.
  Lighter than a full quote, but the reader still has to hunt for the words.
- **Cite where possible.** Show a quote when one is found and show the flag
  anyway when it isn't. This keeps unsupported flags in the output, so it
  fails the same way free description does.

## Why

The reader can check every flag themselves. They can read the quoted sentence,
find it in their own document, and decide whether it says what the flag claims.
They never have to trust the model's summary of a clause. A flag with no
quote is one they cannot check, so it does not appear.

Document analysis can invent clauses. Requiring an exact quote turns that
failure into something visible. A made-up sentence will not be found in the
document, so it can be caught by a program as well as by a person.

## Consequences

- **Product:** fewer flags. A real risk the model cannot quote is dropped, not
  shown with a weaker claim. We accept missing some risks over showing
  unsupported ones.
- **Product:** a risk that spans several sentences needs each sentence quoted.
  Risks that come from something absent from the contract cannot be flagged
  this way.
- **Build:** the model's output must be structured so each flag carries its
  quote as a separate field, and the app checks that the quote appears
  verbatim in the stored text before showing the flag.
- **Build:** the stored text must be exactly what was parsed, with no later
  cleanup that changes characters, or valid quotes will fail the check.
- **Build:** a quote that is only a piece of a sentence is refused, and so is the
  claim made from it. Where the piece can be placed in one sentence, the model is
  given that whole sentence and writes a new claim from it. If it can't, the risk is
  reported as left out. (Added 17 December 2026, after a real ban on other work was
  hidden in every run of one evaluation agreement.)
- **Testing:** tests assert on the check, not on wording. A flag with a
  missing or non-matching quote must never reach the screen.
- **Ruled out:** scanned documents and OCR. A quote is worthless if the text
  it points at was misread.
