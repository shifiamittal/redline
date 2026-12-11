# 0005. Flag when in doubt, and say it directly

Status: accepted

## Decision

When it is unclear whether a clause is a problem, Redline flags it and ranks it
low. Wording states firmly what the quoted sentence says and what it does not
cover. Where the risk depends on the user's situation, one line says on what.

## Alternatives

- **Flag only when sure.** A missed clause is invisible to the user.
- **Cautious wording** ("may potentially affect"). Safe but says nothing.
- **Bold wording** ("you will lose money"). Claims more than the text supports.

## Consequences

- Some flags will be harmless, and the list will be longer.
- No punchy warnings.
- "This sentence does not mention X" is about that sentence only. It must not
  imply the whole document is silent on X.
