# 0007. A document is saved only when the user asks

Status: accepted

## Decision

Extracted text is stored only when the user clicks "Save to library". Before
upload, the user is told that the text is sent to an AI provider, and that a
confidential contract may restrict this.

## Alternatives

- **Save automatically, with a delete button.** Stores confidential text
  without a deliberate choice.

## Why

A client's contract may require its terms to be kept confidential.

## Consequences

- The library does not fill itself. A user who forgets to save loses the
  analysis.
- Not saving does not stop the text reaching the AI provider. Before build,
  check which OpenRouter settings prevent retention and training on the text.
