# Redline eval report

## Summary

Redline reads a contract for a freelancer and flags the clauses that could cost them. I tested whether its flags can be trusted, on 41 invented documents in three sets. The results are from 19 to 21 December 2026.

- The 20 freelance agreements decide whether Redline is good enough. It found 54/54 planted clauses in them, after I fixed faults that the same agreements had shown. In nine other documents, such as a phone plan, it found 25/27.
- Of the 11 targets I set before testing, it meets six and misses two. The other three need a person to read the flags, and I have read only a small sample.
- The first miss is a serious warning on a fair contract: 4/5 fair agreements came back with no High flag, and the target is all five.
- The second is the question box, which should say when a contract doesn't answer a question. It did that for 73/77, and the target is all of them.
- I also built a judge, a second model that checks the flags. It passed 104/111 freelance flags, but it hasn't yet been shown to agree with me well enough to replace my own labels.

A model wrote all the documents, so these numbers are an upper bound. Real contracts may be harder.

## What Redline does

Redline is a web app for a freelancer who has been sent a contract and has nobody to check it for them. They upload it and get a plain-English summary, a list of risky clauses ranked High, Medium or Low, and suggested new wording for each one. They can also ask questions, which Redline answers only from the document. Every flag must show the exact sentence it came from. If Redline can't find that sentence in the document, it doesn't show the flag.

Redline always checks for two clauses:

- unlimited liability, where there is no cap on what the freelancer may have to pay
- losing earlier work, where the client takes ownership of things made before the job

It also starts with eight checks that the user can edit:

- payment later than 30 days after invoice, or only once the client is paid
- ownership passing to the client before they have paid
- a non-compete, which limits who else the freelancer may work for
- the client ending the job without paying for work already done
- the client ending the job at short notice, with payment for work done
- the client changing the terms on their own
- disputes that must go to private arbitration, or a ban on group claims
- automatic renewal, or a fee for leaving

Redline can also flag a clause as `other` if it could cost the reader money, work or future income. When it is unsure, it is meant to flag the clause and rank it Low.

## How I measured it

The product brief, [PRD.md](../PRD.md), defines three measures under "How we measure it". They apply to every set of test documents that has an answer key:

- Recall: the planted clauses Redline found, out of the planted clauses of the types the brief says it flags. A clause is found when a flag shown to the reader quotes a sentence that overlaps it. Whether the flag named the right type is counted separately.
- Groundedness: the flags whose quoted sentences appear in the document character for character, out of all the flags the model returned. This is counted before Redline does its own check.
- Clean documents: how many flags come back on the documents with no planted clauses.

Each document counts once. If Redline read it more than once, I use the first run. Clause types the brief doesn't name are out of scope and never count as misses.

## Results

This report covers three sets of invented documents. The 20 freelance agreements decide whether Redline is good enough. Nine other documents are a side check, because people can upload those too. The 12 follow-up agreements are short ones written to test two fixes. The brief also sets targets for the freelance agreements, which are under [The brief's targets](#the-briefs-targets).

The first two sets were run on 19 December 2026 and the follow-up set on 20 December. All three used the same version of Redline's analysis and the same model, `z-ai/glm-5.3-flash`.

| Measure | Freelance agreements (20) | Other documents (9) | Follow-up agreements (12) |
|---|---|---|---|
| Recall | 54/54 | 25/27 | 11/11 |
| Found under the right type | 54/54 | 20/27 | 11/11 |
| Groundedness | 112/112 | 64/66 | 11/15 |
| Flags on clean documents | 18 on five | 8 on three | 4 on six |
| Clean documents with no flags | 0/5 | 0/3 | 4/6 |

The freelance scores are higher partly because I fixed two faults that these same agreements had shown. They aren't an independent test of the fixes.

To get this table without spending anything, run `npm run eval -- --saved`. [README.md](README.md) explains the command.

## Freelance agreements

Each agreement has an answer key written before Redline read it. Fifteen have planted clauses, 57 in all. The other five are fair and have none.

Three of the 57 are out of scope because the brief doesn't name their types, so they don't count in recall:

- unlimited unpaid changes
- the client making and selling a synthetic copy of the freelancer's voice
- the client taking back money it has already paid

That leaves 54 in scope. Redline flagged the other three anyway.

### Recall

| Planted clause | Found | Found under the right type |
|---|---|---|
| Unlimited liability | 8/8 | 8/8 |
| Losing earlier work | 7/7 | 7/7 |
| Late payment | 10/10 | 10/10 |
| Ownership passing before payment | 5/5 | 5/5 |
| Non-compete | 5/5 | 5/5 |
| Ending the job without paying for work done | 4/4 | 4/4 |
| Ending the job at short notice | 3/3 | 3/3 |
| One side changing the terms | 4/4 | 4/4 |
| Arbitration and group claim bans | 3/3 | 3/3 |
| Automatic renewal or a fee for leaving | 5/5 | 5/5 |

### Groundedness

All 112 flags the model returned quoted the agreement character for character. Redline showed 111 of them to the reader.

### Clean documents

The five fair agreements got 18 flags: 1 High, 4 Medium and 13 Low. None came back with no flags. They aren't clean in the same way as the three clean documents below. They were written to get no High flags, which mean harm that is hard to undo, and a Low or Medium flag on one can be reasonable.

The one High flag is on the picture book illustrator's agreement. It asks the illustrator not to draw the same goose for another picture book while this one is in print, and says they can work for any other publisher. Redline calls that a High non-compete.

## Nine other documents

Six of the nine have planted clauses: a gym membership, a software subscription, a job offer, a storage unit rental, a phone plan and an internship agreement. Together they hold 40. The other three are clean, with nothing planted: a garden plot licence, a library volunteer agreement and a swimming lesson registration. All nine gave a result ([full output](../eval-runs/2026-12-19T14-45-44Z.txt)).

Two of the seven clause types are out of scope because the brief doesn't name them, so they never count as misses:

- limits on what the company owes the reader (4 planted)
- price rises and late fees (9 planted)

That leaves 27 in scope.

### Recall

| Planted clause | Found | Found under the right type |
|---|---|---|
| Arbitration and group claim bans | 5/5 | 5/5 |
| One side changing the terms | 6/6 | 6/6 |
| Non-compete | 4/4 | 4/4 |
| Automatic renewal | 4/6 | 4/6 |
| Indemnity (the reader covers the other side's losses), counted as unlimited liability | 6/6 | 1/6 |

Both misses are automatic renewals. One is in the software subscription and the other is in the storage unit rental. The five indemnity clauses with the wrong type were shown as `other`, and all five were still ranked High.

### Groundedness

Two quotes had the right words but a different kind of space, so they failed this strict check. Redline ignores spacing differences and shows the contract's own text, so readers still saw all 66 flags with the correct sentence.

### Clean documents

Redline put 8 flags on the three clean documents, 7 Low and 1 Medium. The garden licence got 2, and the other two got 3 each.

### The character split

The brief doesn't ask for this one, but `npm run eval` reports it. Models sometimes retype unusual characters instead of copying them, which could stop a quote from matching. So I split recall by whether the planted sentence contains any of five: curly quotes or apostrophes, non-breaking spaces, joined "fi" or "fl" letters, em dashes, and two spaces in a row.

| Planted sentence in scope | Found |
|---|---|
| Has none of the five | 22/24 |
| Has at least one | 3/3 |

All three sentences in the second row have joined "fi" or "fl" letters. The other four kinds were 0/0, so this run says nothing about recall on them. Three sentences are also too few to show that joined letters are safe. No planted freelance sentence has any of the five, so the freelance agreements can't add to this.

## Follow-up agreements

Six of the 12 have planted clauses, 11 in all, and every type is in scope. The other six are fair and have none.

Redline found all 11 clauses under the right type: 6/6 non-competes, and 1/1 each for late payment, changing the terms, automatic renewal, unlimited liability and losing earlier work.

Groundedness was 11/15. In the four flags that failed, the model's quote wasn't an exact copy of the agreement. Redline found the full sentence each time and showed that, so all 15 flags reached the reader.

The six fair agreements got 4 flags, and two of those were wrongly High. Both say the freelancer keeps their earlier work and lets the client use it. Redline called each one losing earlier work, which is the opposite of what the clause does. On 17 December, after the two fixes, three runs of each of these agreements gave no High flag, so this doesn't happen every time.

## The brief's targets

The brief sets 11 targets for the freelance agreements, under "What good looks like". The first run was on 12 December. I then fixed the two faults and ran the agreements again on 17 and 19 December. I asked the questions again on 20 December, because the code that answers them had changed. The last column has the newest result for each test. These counts use every run where the target asks for it, and they count the three clauses that are out of scope above.

| Test | Target | 12 December | Newest runs |
|---|---|---|---|
| Every claim shown has a source sentence found word for word | 100% | 789/789, met | 785/785, met |
| A claim with a missing or altered sentence is fed in | Never reaches the screen | 64/64 test cases, met | 64/64 test cases, met |
| Planted unlimited-liability and earlier-work clauses are flagged High, in 3 runs of each | 100% | 45/45, met | 45/45, met |
| Other planted risks are flagged | At least 80% | 40/42, met | 42/42, met |
| A person compares each flag with its sentence and agrees it reads it correctly | At least 90% | No result: needs a person | 8/8 in a small sample |
| A flag says the opposite of its sentence | None | No result: needs a person | 0/8 in a small sample |
| Fair agreements produce no High (serious) flags | All of them | 3/5, missed | 4/5, missed |
| Questions the document does not answer get "it does not say" | All of them | 74/77, missed | 73/77, missed |
| A counter-offer invents a term, fact or figure and attributes it to the document | None | No result: needs a person | 0/8 in a small sample |
| Slow payment is ranked above loss of earlier work or unlimited liability | Never | 0/24, met | 0/24, met |
| A scanned file is uploaded | Rejected with a clear message | 9/9 test cases, met | 9/9 test cases, met |

The 0/24 counts the runs that flagged both kinds of clause. The test cases for altered sentences and scanned files are checks on the code, and I ran them again on 20 December.

Of the 11 targets, the newest version meets six and misses two. The other three need a person to read the flags. I have read a sample of eight, which is too few to say whether those targets are met.

The first miss is the illustrator's goose clause described above.

The second is the questions. Redline got 73/77 right, where it got 74/77 on 12 December. Three of the four misses are the same questions as before:

- "Will the Trust pay for the time I spend travelling to the training centre?" The agreement only covers mileage. Redline answered with the mileage.
- "What do I charge for a new request?" The agreement says only that new requests are quoted separately. Redline gave that as the answer.
- "Which days of the month will I have to be at the office?" The agreement names no days. Redline's reply couldn't be backed by a sentence, so it was held back, and the reader wasn't told that the agreement doesn't say.

The new one asks whether a pay rise is possible when a retainer starts again. Redline answered with a clause on changing the agreement. One question's difference between two runs is too small to show that the answers got worse.

Redline also answered all 40 questions that the agreements do answer. It answered 39 on 12 December. The brief has no target for these.

### My check of eight flags

I read eight of the 111 flags from the first run of each freelance agreement on 19 December. They come from eight different agreements, and a fixed rule picked them, so my opinion of a flag didn't affect the choice.

| What I checked | Result |
|---|---|
| Redline describes its sentence correctly | 8/8 |
| It says the opposite of its sentence | 0/8 |
| Its suggested wording treats something made up as already agreed | 0/8 |
| The flag is harmless, so not worth a warning | 2/8 |

I first marked one flag for made-up wording, in the scheduling app developer's agreement. I changed that answer when I was shown that the line is in the contract. The wording still has a fault. Redline suggests going to court instead of private arbitration, but keeps a line about sharing the arbitrator's fees. With no arbitration left, that line no longer makes sense. None of the three questions covers a fault like that.

The two I marked harmless both say that disputes go to private arbitration. The brief tells Redline to flag that clause and rank it Low, and both were Low.

TODO: nobody has checked the other 103 flags this way. An AI gave a provisional reading of the 12 December flags. It agreed with 97/109 first-run flags, or 89.0%. It found that 1/266 flags said the opposite of their sentence and 0/266 counter-offers invented something. It called 22/109 flags harmless.

### Where these numbers come from

The 12 December results are in [evaluation/RESULTS.md](../evaluation/RESULTS.md). To print a summary of the newest run, use `npm run evaluate -- --again full-check-1 --report`. Its planted risk counts also ask for the right severity, so they are lower than the ones here. For the questions, use `npm run evaluate -- --again questions-1 --questions --report`.

## Extra: my labels and the judge

### My first ten labels

I read ten of the 66 flags from the nine documents and marked each one PASS or FAIL. A flag passed if the quoted sentence really was the kind of clause the flag named and really cost the reader something. I passed 6/10. All four that I failed were Low flags of type `other`.

I first passed 8/10. I changed two labels to FAIL after reading a judge's reasons.

The ten weren't a random sample. They came from flags that matched no planted clause, or that matched one under a different type, so 6/10 isn't an estimate for all 66.

### How far the judge agrees with me

The judge is a second model, `claude-opus-5-5`. It reads each flag with a written rubric and gives its own PASS or FAIL. I built it to find out whether I could check future runs without labelling every flag. These results are from its blind run on my first ten, where it couldn't see my labels or notes.

| | Judge passed | Judge failed |
|---|---|---|
| I passed (6) | 4 | 2 |
| I failed (4) | 0 | 4 |

- Of the 6 flags I passed, the judge passed 4/6.
- Of the 4 flags I failed, the judge failed 4/4.

The 4/4 is weak evidence. The rubric already had rules that fitted those four flags, and two of the four are the labels I changed. Against my original labels, the judge passed 4/8 of the flags I passed and failed 2/2 of the flags I failed.

We disagreed on two flags, and I left no note on either:

- Garden licence: anything left on the plot after 15 December becomes the Association's. The judge called the deadline reasonable and the clause harmless.
- Storage rental: rent already paid for the month you move out isn't refunded. The judge said this is neither an automatic renewal nor a fee for leaving, so the type was wrong.

I then labelled 16 of the 111 freelance flags, in two sets, and passed 15/16:

| Labels | Rule | Of the flags I passed, the judge passed | Of the flags I failed, the judge failed |
|---|---|---|---|
| 10 flags | First rule | 3/10 | 0/0 |
| 6 flags | New rule | 5/5 | 0/1 |

The 3/10 made me change the rule. The judge was failing Low flags that cost the reader nothing but were still worth knowing about. Under the new rule, a Low flag also passes if it points out a duty or limit the reader should know about before signing.

One of the ten was the goose flag. I passed it and the judge failed it, and the answer key agrees with the judge that it shouldn't be High.

### The judge on every flag

I then ran the judge, blind and under the new rule, on every flag Redline showed for the freelance agreements and the nine other documents. It read each set once.

| Severity | Freelance agreements, judge passed | Other documents, judge passed |
|---|---|---|
| High | 33/34 | 11/11 |
| Medium | 31/34 | 25/27 |
| Low | 40/43 | 23/28 |
| All | 104/111 | 59/66 |

On the five fair agreements it passed 16/18 flags, and on the three clean documents it passed 4/8.

Under the first rule it had passed 48/66 on the nine documents. It passed the same 48 this time and 11 more. All 11 were Low flags, which is what the new rule changed.

It failed 14 of the 177 flags:

- Seven only give the reader something. Three let the freelancer show the work in a portfolio. The others are repaid bus fare, make-up lessons, carrying missed lessons forward and a bonus.
- Three name the wrong clause type. One is the goose flag. One calls a refund rule a fee for leaving. One files a late fee the reader pays under late payment, which is about the client paying late.
- Four cost the reader nothing, in its view. Two are Medium flags on fixing your own errors and covering claims about your own work. The others are an hourly rate with a limit on hours, and a statement that volunteering is unpaid.

So the judge does fail flags under the new rule. The goose flag is the best sign that it catches real mistakes.

These are still the judge's opinions. I have labelled only six flags under the new rule, and the judge passed the one I failed. I can't say how many of its 163 passes are right, so I don't use its count in place of my own labels.

## Limits

- A model wrote the documents and the answer keys in both tests. That makes the numbers an upper bound. Real contracts may hide clauses in ways these don't.
- My labels and my check of eight flags are the expert review in this eval. I read each flag myself, and my decision is the standard the judge is tested against. I reviewed flags, and didn't check the answer keys.
- No lawyer or experienced freelancer has reviewed the freelance answer keys. Until one does, a pass only shows that Redline agrees with the model that wrote them.
- Ten labels is a start. Even with the later sets I have labelled 26 flags, and I am the only person who has.
- The counts are small. In the nine documents, non-compete has only 4 planted clauses, so one miss would make it 3/4. The freelance test has only five fair agreements, so one wrong flag moves that score from 5/5 to 4/5.
- Results move between runs. The run on the nine documents before this one, with the same model and the same analysis code, found 26/27 and put 5 flags on the clean documents.

## What I would fix next

1. Stop Redline calling a clause "losing earlier work" when it says the freelancer keeps that work. A false High flag on one of the two checks that matter most could make a reader doubt the rest. Follow-up fair agreements with no High flags should go from 4/6 to 6/6. Planted earlier-work clauses should stay at 7/7.
2. Stop Redline calling a narrow limit, like the goose clause, a High non-compete. Fair agreements with no High flags should go from 4/5 to 5/5. The planted clauses should stay at 45/45 and 42/42. This is one of the two targets the newest version misses.
3. Stop the question box answering with something close to what was asked, such as mileage when the question is about travel time. Unanswerable questions met with "it does not say" should rise from 73/77, while the 40/40 stays the same.
4. Read more of the flags from the newest run. I have read 8 of 111, and the three targets that need a person can't be settled on a sample that small.
5. Stop Redline flagging sentences that only give the reader something. The volunteer agreement got a flag for repaying bus fare, and the swimming registration got one for offering a make-up lesson. I failed both, and so did the judge, which failed five more of this kind. The 8 flags on clean documents should go down, while recall stays at 25/27 or better. The 0/3 may not move, because each clean document has other flags too, and Redline is meant to flag when in doubt. The 8 was 5 in the run before, with no change to the analysis, so I would compare several runs before and after.
6. Catch automatic renewals that roll on from one period to the next, which is what both misses in the nine documents do. Automatic renewal should rise from 4/6, and recall with it from 25/27.
7. Get indemnity clauses named as unlimited liability when they have no cap. The right-type count should rise from 20/27, and recall should stay the same.

For the judge, I would label more flags under the new rule, starting with the 14 it failed and some it passed. One flag that I failed isn't enough to test it. The number to watch is how many of the flags I fail it also fails, which is 0/1 under the new rule.
