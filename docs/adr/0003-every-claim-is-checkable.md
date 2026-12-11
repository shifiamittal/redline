# 0003. "Every claim is checkable" is the headline

Status: accepted. Extends 0001 from flags to all claims.

## Decision

Redline leads with one promise: every claim about the user's document shows the
exact sentence it rests on. This covers risk flags, summary points and
question-box answers. A claim whose source cannot be shown is not displayed.

## Alternatives

- **"Built for freelancers" as the headline.** Easiest angle for existing
  freelancer tools to copy.

## Why

The feature list is not new. Checkable output is one of the two angles the
research leaves open, though neither is validated.

## Consequences

- Fewer flags than competitors, and a thinner look on a feature comparison.
- Missing clauses (for example, no late-payment fee) cannot be flagged.
- The app can verify that a quoted sentence is in the document, not that the
  claim reads it correctly. Product copy must not promise correctness.
