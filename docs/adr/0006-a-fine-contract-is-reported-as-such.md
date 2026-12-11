# 0006. A fine contract is reported as such

Status: accepted

## Decision

When nothing serious is found, Redline says "We found no serious risks in what
we checked" and lists the checks. Minor flags may still appear, marked as minor.
Redline never says a contract is safe.

## Alternatives

- **Always show the weakest points.** If every contract gets warnings, users
  stop believing them.

## Consequences

- Redline will not always seem to find something.
- This message is about what Redline checked, so it has no source sentence. It
  is the stated exception to 0003.
