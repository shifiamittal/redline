# 0004. What gets flagged, and how it ranks

Status: accepted

## Decision

- A clause is flagged if it could cost the freelancer money, work or future
  income, even if the clause is common.
- Hard-to-undo harm ranks above likely but recoverable harm. A client taking
  the freelancer's earlier work ranks above slow payment.
- Two fixed checks always run, whatever the user's red lines say: unlimited
  liability, and losing earlier work. The user's red lines are added on top.

## Alternatives

- **Flag only what is worse than usual.** Quieter, but there is no reliable
  data on what is usual, and the document cannot prove it.
- **Rank by how common the problem is.** Puts payment terms first, as the
  research does.
- **Red lines are the whole analysis.** Full user control, but a beginner can
  remove a warning without knowing what it protects.

## Consequences

- Ordinary contracts will often show flags.
- The ranking departs from the research, which puts payment terms first.
- A user cannot silence the two fixed checks. This narrows "red lines drive the
  analysis" in CLAUDE.md.
