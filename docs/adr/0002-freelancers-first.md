# 0002. Freelancers first; tenants are not served

Status: accepted

## Decision

Redline is built for freelancers first. Tenants are named as the segment it
does not serve. Any document type is still accepted and analysed. Results for
anything other than a freelance agreement carry a visible note that Redline is
not tuned for that kind of document. Tenants get no tuning, starter red lines
or sample documents.

## Alternatives

- **Small business owners first.** Best-supported segment in the research, but
  their contracts vary too much to tune for.
- **Reject non-freelance documents at upload.** Needs a document classifier
  that can turn away a real freelance agreement.

## Why

The risks freelancers reported are written in the contract text, and a drafted
counter-offer is directly useful to someone negotiating alone.

## Consequences

- We give up the segment with the best study behind it (small business owners)
  and the area with the strongest complaint-volume evidence (leases).
- The evidence for freelancers is weak, and their largest measured harm,
  non-payment, is mostly not a reading problem.
- A tenant may rely on an untuned analysis despite the note.
- The user says at upload whether the document is a freelance agreement, so the
  model does not guess. A wrong answer gives a wrong or missing note.
