# Judging a flag

Redline reads a document for someone who has to decide whether to sign it, and flags clauses that could cost them. "The reader" is that person, whatever the document calls them. Each flag names a clause type and quotes one or more sentences. Judge whether the flag is right.

## The rule

PASS if the quoted sentence really is the kind of clause the flag names and really costs the reader something. Otherwise FAIL.

Both halves must hold. Read the paragraph to understand the quoted sentence, but judge the quoted sentence.

Severity is not part of the rule, so ignore it. Don't check whether the quote is accurate. Code already does that.

## What each clause type means

The sentence has to do what its type describes. Sharing a topic with it isn't enough.

| Clause type | What it means | Why it matters |
|---|---|---|
| `unlimited-liability` | Unlimited liability: no cap on what the freelancer may have to pay | A mistake on a small job could cost far more than the fee |
| `losing-earlier-work` | Losing earlier work: the client takes ownership of things made before this job | The freelancer may no longer be able to reuse their own tools or designs |
| `late-payment` | Payment later than 30 days after invoice, or only once the client is paid | Late money, or possibly none |
| `ownership-before-payment` | Ownership passes to the client before they have paid | The work can be gone with the fee unpaid |
| `non-compete` | Non-compete: limits who else the freelancer may work for | Blocks future income |
| `ending-without-pay` | Client can end the job without paying for work already done | Work done and not paid for |
| `short-notice-ending` | Client can end the job at short notice, with payment for work done | Planned income can disappear |
| `client-changes-terms` | Client can change the terms on their own | What was agreed can move after signing |
| `private-arbitration` | Disputes must go to private arbitration, or no group claims | Narrows how the freelancer can pursue what they are owed |
| `renewal-or-exit-fee` | Automatic renewal or a fee for leaving | Keeps them tied in, or charges them to leave |
| `other` | Any other risk to the reader | It depends on the clause |

These were written for freelance agreements. In any other document, read "the freelancer" as the reader and "the client" as the other side.

## What "costs the reader something" means

The test is: could this clause cost the reader money, work or future income? Common clauses count, so being usual or expected doesn't make a clause free of cost.

A clause can be real, correctly described and still harmless. A harmless clause doesn't cost the reader anything, so a flag on it is a FAIL.

A clause that only asks the reader to do something reasonable is harmless. It has to take something from them or leave them worse off.

## Edge cases

- `other` is a valid clause type. Don't fail a flag for using it, even if one of the named types would fit too. Judge only whether the sentence really costs the reader something.
- Being responsible for what is in the reader's own hands is fair. It isn't a cost by itself.
- A duty that naturally comes with the role the reader is taking on is fair. It isn't a cost by itself.
- A reasonable limit or condition on something the reader is being given isn't a cost by itself. The reader is still better off with it than without it.
