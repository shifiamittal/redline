# Redline: product brief

Severity levels, the starter red lines and the test targets are accepted for
now. Revisit them once test results exist.

## Who this is for

A freelancer who has been sent a client's contract and has to decide whether to
sign it, with nobody checking it for them. They are not a lawyer and may not
know terms such as "liability" or "IP assignment". Words on screen must make
sense to them.

**What they do today instead.** The research does not show this well.

- Some sign and miss things. One wrote "I didn't catch it" about a buried
  non-compete (quoted below).
- At least one read the contract, caught the problem and negotiated alone.
- A lawyer is an option at about $390 a review (a marketplace's own figure, seen
  only in a search summary). A forum reply calls that not cost-effective for
  low-value contracts.

Nothing shows how many freelancers do each, or whether they paste contracts
into a general chatbot.

**Not served: tenants.** A lease can be uploaded and is analysed, but gets no
tuning, starter red lines or samples.

## The problem

A clause that costs a freelancer work, money or future income can sit in a
contract they were able to read and did not catch.

> "I signed a freelance contract with a non-compete clause buried deep in the
> fine print." / "I didn't catch it." / "It cost me a major client and months of
> frustration."
>
> [Product Hunt post](https://www.producthunt.com/p/introduce-yourself/i-got-burned-by-a-contract-i-didn-t-read-so-i-built-an-ai-to-read-them-for-me)

The author went on to build a competing product, so this is a founder's story,
not an independent user's. The wording came through a tool that summarises
pages. Check it against the page before using it publicly.

A second developer found a clause claiming "anything I brought into the project
including tools, libraries, and code", asked for a change, and lost the project
([DEV Community](https://dev.to/not_varunkv/the-contract-clause-that-almost-cost-me-my-entire-codebase-j9d)).
So spotting a clause does not remove the cost of objecting to it.

**The limit of the case.** The research verdict is that "Redline as described is
not supported as a differentiated product." Cheap tools already flag clauses and
suggest wording. Version one exists to test one thing: whether the analysis can
be trusted.

## What the first version does

1. **Sign in.** Each user's red lines and saved documents are theirs alone,
   enforced in the database.
2. **Warn before upload.** The text will be sent to an AI provider, and a
   confidential contract may not allow that.
3. **Read the document in the browser.** PDF with real text, and Word, in
   English only. The file is never stored. Scanned or image-only files are
   rejected with a clear message.
4. **Ask what the document is.** At upload the user says whether it is a
   freelance agreement. Anything else is still analysed, with a note that
   Redline is not tuned for it.
5. **Summarise in plain English.** Each point shows its source sentence.
6. **Flag risky clauses**, ranked by severity, each with its exact source
   sentence. A flag whose sentence is not found word for word in the stored text
   is not shown.
7. **Draft a counter-offer for each flag.** It is suggested new wording, and
   states nothing about the document that the document does not say.
8. **Answer questions from the document only**, showing the source sentence.
   When the document does not answer, say so.
9. **Let the user edit their red lines.** They start with a ready-made list. The
   analysis follows it, plus two checks that cannot be removed. A red line the
   user writes is Medium severity.
10. **Report a fine contract honestly:** "We found no serious risks in what we
    checked", with the list of checks. Never "this contract is safe".
11. **Save to a library only when the user clicks save.** Saved documents can be
    reopened and deleted. Otherwise the text is not stored.
12. **Explain Redline on a public landing page** that anyone can open before
    signing in, with a way to create an account or sign in. It shows a sample
    analysis of an invented contract, so a visitor can see the result before
    signing up. Like everything else on screen, it states only what Redline
    does. It is needed because Redline is deployed on the web for real users
    to find and try, not only for the evaluation.
13. **Publish a privacy policy and terms of use**, linked from the landing page
    and sign-up. They describe only what Redline actually does with the text:
    it is read in the browser, sent to an AI provider for analysis, and stored
    only when the user saves it. Someone qualified checks both before launch.

Only two messages appear without a source sentence: "the document does not
answer this" and "no serious risks in what we checked".

**How flags are written.** Say firmly what the sentence says and what that
sentence does not cover. Where the risk depends on the user's situation, add one
line saying on what. For example: "The client can end the job with 14 days'
notice. This sentence doesn't mention payment for unfinished work. This matters
more if the project is long." Not "may potentially affect you", and not "you
will lose money".

## What good looks like

Test on a fixed set of invented freelance agreements, each with an answer key
written before the model sees it: 20 agreements, 5 of them deliberately
reasonable.

The answer key needs checking by someone who knows contracts, such as a lawyer
or a very experienced freelancer. Without that, a pass only shows that Redline
agrees with us.

| Test | Pass |
|---|---|
| Every claim shown has a source sentence found word for word (apart from the two messages above) | 100% |
| A claim with a missing or altered sentence is fed in | Never reaches the screen |
| Planted unlimited-liability and earlier-work clauses are flagged High, in 3 runs of each | 100% |
| Other planted risks are flagged | At least 80% |
| A person compares each flag with its sentence and agrees it reads it correctly | At least 90% |
| A flag says the opposite of its sentence | None |
| Reasonable agreements produce no High flags | All of them |
| Questions the document does not answer get "it does not say" | All of them |
| A counter-offer invents a term, fact or figure and attributes it to the document | None |
| Slow payment is ranked above loss of earlier work or unlimited liability | Never |
| A scanned file is uploaded | Rejected with a clear message |

Also count the flags a reader judges harmless. There is no pass mark, because we
chose to flag when in doubt, but if most are harmless that choice needs another
look.

## How we measure it

We measure Redline the same way on every set of test documents that has an answer
key, including any set we add later:

- **Recall:** planted clauses found, out of the planted clauses of the types this
  brief says Redline flags. A clause is found when a flag shown to the reader
  quotes a sentence that overlaps it. Whether that flag named the right type is
  counted separately.
- **Groundedness:** flags whose quoted sentences appear in the document character
  for character, out of all the flags the model returned. This is counted before
  Redline drops the ones it can't back.
- **Clean documents:** how many flags come back on the documents with no planted
  clauses.

Each document counts once. If it was read more than once, the first run counts.
A clause type that "My red lines" doesn't name is out of scope and never counts as
a miss. A document that gets no result is left out of every count, and the report
says how many were.

`npm run eval` measures every set. There are three now:

- **The 20 freelance agreements** decide whether Redline is good enough, against the
  targets above. The five reasonable ones have no planted clauses. They should get no
  High flags, but a lower flag on one can be fair.
- **Nine invented documents from outside this project**, such as a gym membership and
  a job offer, are a side check, because people can upload those too. They have 40
  planted clauses, and three of the nine are clean and should get no flags. Two of
  their seven clause types are out of scope: limits on what the company owes the
  reader, and price rises and late fees.
- **Twelve short follow-up agreements** were written to test two fixes. Six are
  reasonable and have no planted clauses. Like the five above, they should get no
  High flags.

**The limit.** A model wrote all three sets, so the numbers are an upper bound and never a
promise to a reader. None of the nine is a freelance contract, so a good result on
them doesn't show that Redline works for freelancers.

## My red lines

**The test for flagging:** could this clause cost the freelancer money, work or
future income? Common clauses count. When unsure, flag it and rank it low.

**The ranking rule:** harm that is hard to undo ranks above harm that is likely
but recoverable.

**Severity levels:**

- **High:** hard to undo.
- **Medium:** likely to cost money or work, but recoverable or limited.
- **Low:** doubtful, or depends heavily on the situation. This is "minor".

"No serious risks" means no High or Medium flags.

### Always checked, cannot be removed

| Clause | Severity | Why it matters |
|---|---|---|
| Unlimited liability: no cap on what the freelancer may have to pay | High | A mistake on a small job could cost far more than the fee |
| Losing earlier work: the client takes ownership of things made before this job | High | The freelancer may no longer be able to reuse their own tools or designs |

### Starter list, editable

| Red line | Severity | Why it matters |
|---|---|---|
| Payment later than 30 days after invoice, or only once the client is paid | Medium; High if payment depends on the client being paid | Late money, or possibly none |
| Ownership passes to the client before they have paid | High | The work can be gone with the fee unpaid |
| Non-compete: limits who else the freelancer may work for | High | Blocks future income |
| Client can end the job without paying for work already done | High | Work done and not paid for |
| Client can end the job at short notice, with payment for work done | Low | Planned income can disappear |
| Client can change the terms on their own | Medium | What was agreed can move after signing |
| Disputes must go to private arbitration, or no group claims | Low | Narrows how the freelancer can pursue what they are owed |
| Automatic renewal or a fee for leaving | Medium | Keeps them tied in, or charges them to leave |

The research does not rank these for freelancers. Payment terms have the best
support. Ownership and liability rest on advice articles and two stories.

**A red line can only catch what is written.** "Charge a late fee" cannot flag a
contract that never mentions one, and a payment red line cannot flag a contract
with no payment date. The question box can say the document does not say.

## The calls I made and what I gave up

| Choice | Chosen against | Who is worse off |
|---|---|---|
| Freelancers first | Small business owners, the best-studied segment | Small business owners, whose varied contracts get no tuning |
| Do not serve tenants, but still accept leases | Rejecting other documents; serving tenants | Tenants, who have the strongest complaint evidence and may rely on a weaker analysis despite the note |
| "Every claim is checkable" is the headline | "Built for freelancers" | Users exposed by a missing clause, which cannot be flagged |
| Flag anything that could cost you, even if common | Flag only what is worse than usual | Users with ordinary contracts, who still get warnings |
| Flag when in doubt | Flag only when sure | Users who stop reading a long list, or spend time on harmless flags |
| Rank hard-to-undo harm first | Rank by how common the problem is | Freelancers for whom this month's payment matters most |
| Two checks cannot be removed | The user's list is the whole analysis | Experienced freelancers who have accepted that risk and still see it |
| Direct wording, limited to the sentence | Cautious or bold wording | Users who needed a louder warning to act |
| Report that nothing serious was found | Always show the weakest points | Users with a risk we missed, who may feel reassured |
| Save only on request | Save automatically | Users who forget to save and lose their analysis |

## What we are not building, and why

- **Payments and billing.** Excluded from this version. Redline is free. The
  research found no willingness-to-pay data to price against.
- **OCR for scanned documents.** A quote is worthless if the text was misread.
- **Sharing a document between users.** Excluded from this version.
- **Tuning for other segments or document types.** Freelancers come first.
- **Blocking other document types.** It could turn away a real freelance
  agreement.
- **Flags for missing clauses.** There is no sentence to show.
- **Automatic saving.** A client's contract may be confidential.

Anything not in the numbered list above is not built without asking first.

## What the research could not tell us

- **Whether anyone wants this.** No usage or traction data was found for the
  cheap competing tools.
- **Whether anyone would pay.** Only list prices exist.
- **How common or costly the harm is.** The stories are few and mostly mild.
  Reddit and several forums could not be reached.
- **Which clauses hurt freelancers most.** The ranking in the research is a
  judgement. Nothing usable was found on kill fees or unilateral termination.
- **Whether reading helps with the biggest harm.** About half of freelancers had
  trouble getting paid in a year (Freelancers Union, 2015, self-selected). Much
  of that may be clients not paying whatever the contract says.
- **Whether competitors already quote source sentences.** No evidence either
  way, so our headline may not set us apart.
- **What freelancers do today**, and whether they will take the time to upload a
  contract. The one survey on signing unchanged covers business owners, and
  blames time pressure.
- **Whether our trust approach works.** A quoted sentence shows where a claim
  came from, not that the claim is right.

## Check before building

Which OpenRouter settings stop the provider keeping or training on the text.

Decided: those settings are turned on before launch. Once someone has checked
they are on, the privacy policy and landing page may say "The AI provider
doesn't keep or train on your contract." Until then, they say only what is
already true: the file stays in the browser, the text is sent to an AI provider for analysis, and nothing is stored unless the user clicks save.

Decision records: `docs/adr/`. Terms: `CONTEXT.md`.
