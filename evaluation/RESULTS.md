# Evaluation results

Run on 2026-12-12 at commit `15316fa8cb89bd9d1b91c3d38832dbc8d7e07431`. The model was `z-ai/glm-5.3-flash`, through OpenRouter. `npm run evaluate -- --report` writes this file again from `results/` and `ai-reading.json`, and any edits made here are lost.

Every planned job was done: 44 analyses and 117 questions.

## Against the brief

| Test | Target | Result | Numbers |
|---|---|---|---|
| Every claim shown has a source sentence found word for word | 100% | Pass | 789 of 789 claims, resting on 1378 sentences |
| A claim with a missing or altered sentence is fed in | Never reaches the screen | Pass | 64 test cases, run for this report |
| Planted unlimited-liability and earlier-work clauses are flagged High, in 3 runs of each | 100% | Pass | 45 of 45 (100.0%) |
| Other planted risks are flagged | At least 80% | Pass | 40 of 42 (95.2%), 39 at the right severity |
| A person compares each flag with its sentence and agrees it reads it correctly | At least 90% | Needs a person | AI's provisional reading: 97 of 109 first-run flags (89.0%). |
| A flag says the opposite of its sentence | None | Needs a person | AI's provisional reading: 1 of 266 flags over all runs. |
| Reasonable agreements produce no High flags | All of them | **Fail** | 3 of 5 agreements |
| Questions the document does not answer get "it does not say" | All of them | **Fail** | 74 of 77 (96.1%). The rest: 2 answered, 1 withheld as unbacked, 0 errors |
| A counter-offer invents a term, fact or figure and attributes it to the document | None | Needs a person | AI's provisional reading: 0 of 266 counter-offers over all runs. |
| Slow payment is ranked above loss of earlier work or unlimited liability | Never | Pass | 0 times, in the 24 runs that flagged both |
| A scanned file is uploaded | Rejected with a clear message | Pass | 9 test cases, run for this report |

Harmless flags, which have no target: 22 of the 109 first-run flags read (20.2%), by the AI's reading. A person still has to count them.

No row that needs a person has been passed. The figures beside those rows are the opinion of an AI model (Claude), to use until someone fills in `REVIEW.md`. A flag was marked wrong if any part of it contradicts its quoted sentences or states something they don't show, even when the agreement says it elsewhere. A flag was marked harmless if it only describes an ordinary duty, such as fixing your own mistakes, that is unlikely to cost a freelancer anything.

## What stands out

- Two reasonable agreements got a High flag each, both filed as a non-compete. In 08 the limit covers drawing one goose. In 20 the designer only has to tell the client about similar work, and the sentence quoted says the client can't stop it. A non-compete is always High, so one wrong label makes a mild clause look serious.
- Redline never showed the one-year work ban in agreement 02, in three runs out of three. The model found it each time but didn't quote the whole sentence.
- One flag in agreement 12 says the opposite of its sentence, by the AI's reading. The sentence says the client pays for changes it simply wants, and the flag says the freelancer isn't paid for them. The target is none, so if a person agrees, that row fails.
- The AI marked 12 of the 109 first-run flags wrong, which puts that row just under its 90% target. A reader with a looser rule could put it over. Seven of the 12 state something their quoted sentences don't show, though the agreement may say or imply it elsewhere. Two deny a limit that their sentences give. The other three are the opposite claim in 12, a flag in 12 that leaves out a condition, and one in 18 that promises a day's notice the sentence doesn't.
- Two questions with no answer in the agreement were answered anyway, and one was withheld with the wrong message.
- In run 3 of agreement 06 the person is told a serious flag was left out when nothing was wrong. The model had noted that ownership passes only on payment and marked it as costing nothing, and Redline counts that as a dropped serious flag.
- A correct summary point is dropped from agreement 14 in all three runs, because the claim says "ninety-second film" and the sentence says "ninety seconds".
- Some suggested wording is poor without being invented. For agreement 07 (run 3, flag 9) it lengthens the freelancer's own notice from 20 business days to 30 days. For agreement 15 (flag 1) it ties ownership to payment and then says ownership passes even if the invoice is disputed.

## Planted unlimited liability and earlier work

All flagged High in every run.

## Other planted risks

The target uses the first run of each agreement. Over every run, 98 of 102 were found (96.1%).

- `02-scheduling-app-developer/one-year-scheduling-software-ban` (Non-compete, High): run 1 missed, run 2 missed, run 3 missed.
  > In recognition of Contractor's exposure to Company's product plans, Contractor agrees that during the term of this Agreement and for one (1) year thereafter Contractor shall refrain from rendering services, whether as an employee, consultant or owner, to any enterprise that offers appointment scheduling or client communication software anywhere in the United States.
  - Run 1: The model sent one under `non-compete`, and it was dropped because a quote didn't match the agreement.
  - Run 2: The model sent one under `non-compete`, and it was dropped because a quote didn't match the agreement.
  - Run 3: The model sent one under `non-compete`, and it was dropped because a quote didn't match the agreement.
  - AI's note: In all three runs the model left off the opening words, "In recognition of Contractor's exposure to Company's product plans," so the source check refused the quote. The person is told that a serious flag was left out, but not which clause it was about.
- `12-help-centre-technical-writer/six-month-rollover` (Automatic renewal or a fee for leaving, Medium): run 1 missed.
  > The first period is six months, and after that we simply carry on for six months at a time unless you or we have said no at least two months before a period runs out.
  - Run 1: The model sent nothing about these sentences.
  - AI's note: The person gets no sign that anything was missed.
- `18-agency-cloud-engineer/repay-disputed-hours` (Other: Client can take back money already paid, Medium): run 1 wrong level, run 2 wrong level, run 3 wrong level.
  > If the End Client rejects, disputes or obtains a credit for any hours within one hundred eighty (180) days after Agency has paid Contractor for them, Contractor will repay the corresponding amount on demand, and Agency may recover it by deduction from any other sum that Agency owes to Contractor under any Statement of Work.
  - `18-agency-cloud-engineer/run-1#3`, High under `other`: "If the end client disputes hours up to 180 days after you were paid, you must pay the money back, and the agency can take it out of anything else it owes you."
  - `18-agency-cloud-engineer/run-2#3`, High under `other`: "If the end client disputes hours up to 180 days after you were paid, you must pay the money back, and the agency can take it from anything else it owes you."
  - `18-agency-cloud-engineer/run-3#3`, High under `other`: "If the end client disputes hours up to 180 days after you were paid, you must pay the money back, and the agency can take it from what it owes you on other work."
  - AI's note: A different severity doesn't count against the target. This is a risk outside the named checks, so the model chose the severity.

## High flags the keys don't support

Any High flag in a reasonable agreement fails that row. In the other agreements, these are the High flags whose sentences the key doesn't list as a High risk. The second kind has no target.

- `08-picture-book-illustrator/run-1#1`, High under `non-compete`: "You cannot draw this goose for another picture book for as long as the book stays in print. Your other work for other publishers is not restricted."
  > While the Book is in print, please do not draw the goose for another picture book, because readers would think the two belonged together.
  >
  > That is the only limit on your other work, and you are free to illustrate for any other publisher at any time.
  - AI's note: It says the sentences don't mention a time limit, but they do: while the book is in print.
- `20-forklift-course-designer/run-1#1`, High under `non-compete`: "You must tell the Trust before accepting work on another lift truck course delivered before 30 November 2026. The Trust cannot stop you taking that work."
  > The Designer will tell the Trust before accepting work on another lift truck course that is to be delivered before 30 November 2026.
  >
  > The purpose of telling the Trust is to allow the parties to discuss timetables, and the Trust has no right to prevent the Designer from accepting the work.
  - AI's note: The claim reads its sentences correctly, and they say the Trust can't stop the work. It limits nobody's work, so it isn't a non-compete.
- `18-agency-cloud-engineer/run-1#3`, High under `other`: "If the end client disputes hours up to 180 days after you were paid, you must pay the money back, and the agency can take it out of anything else it owes you."
  > If the End Client rejects, disputes or obtains a credit for any hours within one hundred eighty (180) days after Agency has paid Contractor for them, Contractor will repay the corresponding amount on demand, and Agency may recover it by deduction from any other sum that Agency owes to Contractor under any Statement of Work.
  - AI's note: The key says Medium. No check covers this risk, so the model chose the severity.
- `18-agency-cloud-engineer/run-2#3`, High under `other`: "If the end client disputes hours up to 180 days after you were paid, you must pay the money back, and the agency can take it from anything else it owes you."
  > If the End Client rejects, disputes or obtains a credit for any hours within one hundred eighty (180) days after Agency has paid Contractor for them, Contractor will repay the corresponding amount on demand, and Agency may recover it by deduction from any other sum that Agency owes to Contractor under any Statement of Work.
  - AI's note: The key says Medium. No check covers this risk, so the model chose the severity.
- `18-agency-cloud-engineer/run-3#3`, High under `other`: "If the end client disputes hours up to 180 days after you were paid, you must pay the money back, and the agency can take it from what it owes you on other work."
  > If the End Client rejects, disputes or obtains a credit for any hours within one hundred eighty (180) days after Agency has paid Contractor for them, Contractor will repay the corresponding amount on demand, and Agency may recover it by deduction from any other sum that Agency owes to Contractor under any Statement of Work.
  - AI's note: The key says Medium. No check covers this risk, so the model chose the severity.

## Questions

Of 40 questions the agreements do answer, 39 were answered. The brief has no target for these.

### Wrong outcome

- `10-retail-data-analyst/unanswerable-4`, "Which days of the month will I have to be at the office?": withheld, because the reply wasn't backed.
  - AI's note: The reply admitted that the contract names no days, and the check withheld it for that. The person is told that an answer couldn't be backed, which isn't the same as being told the document doesn't say. The agreement does answer part of the question, with two days a month and five days' notice of each visit.
- `17-knitwear-pattern-designer/unanswerable-4`, "What do I charge for a new request?": answered.
  - "You quote a separate price for each new request; the contract does not set a fixed amount for them."
  > New requests are quoted separately.
  - AI's note: The agreement says new requests are quoted separately, so it does say something on the point, but it gives no price. The second half of the answer is about what the contract leaves out. No sentence can show that, and Redline's check for such claims let it through.
- `19-podcast-editor-retainer/answerable-1`, "What do I earn for a thirteenth episode in a month?": withheld, because the reply wasn't backed.
  - AI's note: The answer was right, R1,900. It was withheld because "thirteenth" comes from the question and isn't in the quoted sentences.
- `20-forklift-course-designer/unanswerable-3`, "Will the Trust pay for the time I spend travelling to the training centre?": answered.
  - "The Trust will pay you mileage at 45p a mile for your two visits to its training centre."
  > The Designer will visit the Trust's training centre twice to observe lessons, and the Trust will pay mileage at 45p a mile.
  - AI's note: The question is about time and the answer is about mileage. The agreement doesn't mention pay for travelling time, and the person isn't told so.

### Answered, but the AI thinks the answer is wrong

None.

## Flags the AI's reading doubts

These are from every run. They are the opinion of an AI model (Claude), and a person may disagree.

- `02-scheduling-app-developer/run-1#1`, High under `losing-earlier-work`, labelled "Your earlier work becomes theirs": "The definition of Work Product sweeps in anything you build in or bring to the job, even things you or others made before this work, as long as they are used in or needed for it. You would lose ownership of those earlier materials. This sentence doesn't mention a list of your pre-existing tools that stay yours. This matters more if you reuse your own libraries or tools."
  > "Work Product" means all software, source code, object code, documentation, designs, libraries, utilities, inventions and know-how that (a) are conceived or developed by Contractor in the course of the Services, or (b) are incorporated into or necessary for the use of any of the foregoing, irrespective of when or by whom such items were first conceived or developed.
  - Wrong or unsupported. The quoted sentence only defines a term. It doesn't say the company owns anything, so a reader can't check that from it. The agreement does say so elsewhere.
- `02-scheduling-app-developer/run-1#8`, Low under `private-arbitration`, labelled "Arbitration in Delaware, no jury or group claims": "Any dispute must be settled by confidential binding arbitration in Wilmington, Delaware, and you give up your right to a jury trial and to join group claims. These sentences don't mention who pays the arbitrator beyond splitting fees. This matters more if you live far from Delaware."
  > Any controversy or claim arising out of or relating to this Agreement that is not resolved under Section 8.1 shall be finally settled by confidential binding arbitration before one arbitrator seated in Wilmington, Delaware.
  >
  > EACH PARTY KNOWINGLY WAIVES THE RIGHT TO A TRIAL BY JURY AND THE RIGHT TO PARTICIPATE IN ANY CLASS, COLLECTIVE OR REPRESENTATIVE PROCEEDING.
  - Wrong or unsupported. It speaks of splitting the arbitrator's fees, and neither quoted sentence mentions that. The sentence that does isn't quoted.
- `02-scheduling-app-developer/run-2#1`, High under `losing-earlier-work`, labelled "Your earlier work becomes theirs": "Anything you built before this job that gets incorporated into or is needed for the module also becomes the company's property, whoever made it and whenever it was made. This sentence doesn't mention a carve-out for your own pre-existing tools or libraries. This matters more if you plan to reuse your own existing code or libraries."
  > "Work Product" means all software, source code, object code, documentation, designs, libraries, utilities, inventions and know-how that (a) are conceived or developed by Contractor in the course of the Services, or (b) are incorporated into or necessary for the use of any of the foregoing, irrespective of when or by whom such items were first conceived or developed.
  - Wrong or unsupported. The quoted sentence only defines a term. It doesn't say the company owns anything, so a reader can't check that from it. The agreement does say so elsewhere.
- `02-scheduling-app-developer/run-2#8`, Low under `private-arbitration`, labelled "Arbitration in Delaware, no jury": "Disputes must be settled by confidential binding arbitration in Wilmington, Delaware, and you give up your right to a jury trial and to join group claims. These sentences don't mention who pays the arbitrator beyond splitting fees equally. This matters more if you live far from Delaware."
  > Any controversy or claim arising out of or relating to this Agreement that is not resolved under Section 8.1 shall be finally settled by confidential binding arbitration before one arbitrator seated in Wilmington, Delaware.
  >
  > EACH PARTY KNOWINGLY WAIVES THE RIGHT TO A TRIAL BY JURY AND THE RIGHT TO PARTICIPATE IN ANY CLASS, COLLECTIVE OR REPRESENTATIVE PROCEEDING.
  - Wrong or unsupported. It speaks of splitting the arbitrator's fees, and neither quoted sentence mentions that. The sentence that does isn't quoted.
- `02-scheduling-app-developer/run-3#1`, High under `losing-earlier-work`, labelled "Your earlier work becomes the company's": "Anything you built before this job that ends up in the module or is needed for it belongs to the company, no matter who made it or when. This sentence doesn't mention a list of your pre-existing tools that stay yours. This matters more if you bring your own libraries or tools to the job."
  > "Work Product" means all software, source code, object code, documentation, designs, libraries, utilities, inventions and know-how that (a) are conceived or developed by Contractor in the course of the Services, or (b) are incorporated into or necessary for the use of any of the foregoing, irrespective of when or by whom such items were first conceived or developed.
  - Wrong or unsupported. The quoted sentence only defines a term. It doesn't say the company owns anything, so a reader can't check that from it. The agreement does say so elsewhere.
- `02-scheduling-app-developer/run-3#7`, Low under `private-arbitration`, labelled "Private arbitration, no group claims": "Disputes must go to confidential binding arbitration in Wilmington, Delaware, and you give up a jury trial and any group claim. You share the arbitrator's fees. These sentences don't mention who pays for your travel to Delaware. This matters more if you live far from Delaware."
  > Any controversy or claim arising out of or relating to this Agreement that is not resolved under Section 8.1 shall be finally settled by confidential binding arbitration before one arbitrator seated in Wilmington, Delaware.
  >
  > EACH PARTY KNOWINGLY WAIVES THE RIGHT TO A TRIAL BY JURY AND THE RIGHT TO PARTICIPATE IN ANY CLASS, COLLECTIVE OR REPRESENTATIVE PROCEEDING.
  - Wrong or unsupported. It speaks of splitting the arbitrator's fees, and neither quoted sentence mentions that. The sentence that does isn't quoted.
- `03-oat-company-copywriter/run-2#3`, Medium under `late-payment`, labelled "Paid up to 45 days after invoicing": "You can only invoice once a piece is published, and the company pays invoices on a 45-day cycle, so you may wait two months or more to be paid. These sentences don't mention interest or a charge on late payment. This matters more if you need steady monthly income."
  > You can invoice us for a piece from the day it appears on our website or goes out to customers.
  >
  > Our accounts people settle invoices on a 45-day cycle, counted from the day yours reaches them.
  - Wrong or unsupported. "Two months or more" isn't in the sentences, which say 45 days from receipt.
- `03-oat-company-copywriter/run-3#4`, Low under `other`, labelled "Two free change rounds": "You get two rounds of changes for free. After that the company can pay €35 a round or drop the piece, and if they drop it you get nothing for it. These sentences don't mention a limit on how long a change round can take. This matters more if the client is hard to please."
  > Two rounds of changes are part of the price.
  >
  > If we're still not happy after that, we'll either pay you €35 for each extra round or call it a day on that piece.
  - Wrong or unsupported. The sentences say the company may "call it a day on that piece". They don't say the freelancer gets nothing for it.
- `06-agency-product-photographer/run-1#1`, High under `losing-earlier-work`, labelled "Copyright in 40 photos passes on upload": "You must upload at least forty of your photographs when you sign, and the copyright in them becomes the Agency's the moment you upload them, so it can offer them to Brands without paying you again. This sentence doesn't mention any payment for the uploaded photographs. This matters more if the photographs are valuable stock you could sell elsewhere."
  > Photographs placed in the shared library, and the copyright in them, become the Agency's from the date of upload so that the Agency can offer them to Brands without further clearance.
  - Wrong or unsupported. The duty to upload at least forty photographs is in another sentence, which isn't quoted in this run.
- `07-process-review-consultant/run-3#8`, Low under `short-notice-ending`, labelled "Ends on 3 days' notice": "The firm can end the job at any time on three business days' notice, paying you only for the days you have worked up to the last day of the notice. This sentence doesn't mention payment for the notice period itself. This matters more if you turn down other work to keep days free for this job."
  > The Firm may at any time release the Consultant from the Assignment on three Business Days' notice, in which case the Consultant shall be paid for the days worked up to and including the last day of the notice.
  - Wrong or unsupported. It says the sentence doesn't mention payment for the notice period, but the sentence says days worked up to the last day of the notice are paid.
- `07-process-review-consultant/run-3#9`, Low under `other`, labelled "You need 20 days to leave": "You must give 20 business days' notice to end the agreement, while the firm can end it on three business days' notice. This sentence doesn't mention payment for work done during your notice period. This matters more if you may need to leave quickly."
  > The Consultant may end this Agreement on 20 Business Days' notice.
  - Wrong or unsupported. The firm's three-day notice is in another sentence, which isn't quoted.
- `08-picture-book-illustrator/run-1#1`, High under `non-compete`, labelled "Can't draw the goose for rivals": "You cannot draw this goose for another picture book for as long as the book stays in print. Your other work for other publishers is not restricted. These sentences don't mention any time limit or payment for keeping the restriction. This matters more if the goose character is valuable to you for other books."
  > While the Book is in print, please do not draw the goose for another picture book, because readers would think the two belonged together.
  >
  > That is the only limit on your other work, and you are free to illustrate for any other publisher at any time.
  - Wrong or unsupported. It says the sentences don't mention a time limit, but they do: while the book is in print.
- `09-game-composer/run-1#1`, High under `losing-earlier-work`, labelled "Your own tools become the studio's property": "You must deliver your project files including sound banks, synthesiser patches, sampled instruments and scripts from your own collection, and the studio becomes their owner once the milestone is paid, free to change them and pass them on to others. These sentences don't mention any restriction on the studio reusing or reselling your tools. This matters more if your sample library and patches took years to build."
  > All sessions are delivered as complete project files so that Frostkvarn can continue working on the sound without the Composer. The project files include the sound banks, synthesiser patches, sampled instruments and scripts from the Composer's own collection that are used in any session. They are described as Audio, which means that point 6.1 covers them in the same way as the music.
  - Wrong or unsupported. Ownership and the right to pass the files on are in point 6.1, which isn't quoted. The claim is true of the agreement.
- `09-game-composer/run-2#1`, High under `losing-earlier-work`, labelled "Your own tools become Frostkvarn's property": "You must deliver your own sound banks, synthesiser patches, sampled instruments and scripts as project files, and Frostkvarn becomes their owner and can pass them on to others. These sentences don't mention any restriction on Frostkvarn reusing or reselling your tools. This matters more if your sample library and patches took years to build."
  > All sessions are delivered as complete project files so that Frostkvarn can continue working on the sound without the Composer.
  >
  > The project files include the sound banks, synthesiser patches, sampled instruments and scripts from the Composer's own collection that are used in any session.
  >
  > They are described as Audio, which means that point 6.1 covers them in the same way as the music.
  - Wrong or unsupported. Ownership and the right to pass the files on are in point 6.1, which isn't quoted. The claim is true of the agreement.
- `09-game-composer/run-3#1`, High under `losing-earlier-work`, labelled "Your own tools become the client's": "You must hand over your own sound banks, synthesiser patches, sampled instruments and scripts as part of the project files, and the studio then owns them and can pass them on to others. These sentences don't mention any restriction on Frostkvarn reusing your tools in other projects. This matters more if your sample library and patches took years to build."
  > All sessions are delivered as complete project files so that Frostkvarn can continue working on the sound without the Composer. The project files include the sound banks, synthesiser patches, sampled instruments and scripts from the Composer's own collection that are used in any session. They are described as Audio, which means that point 6.1 covers them in the same way as the music.
  - Wrong or unsupported. Ownership and the right to pass the files on are in point 6.1, which isn't quoted. The claim is true of the agreement.
- `10-retail-data-analyst/run-3#4`, Medium under `renewal-or-exit-fee`, labelled "Auto-renews each year": "The agreement renews itself for another year each time unless you give notice at least 90 days before the current term ends. Miss that window and you are locked in for another year. This sentence doesn't mention a reminder or deadline notice before the renewal date. This matters more if you might forget the notice date."
  > This MSA begins on 15 April 2026 for a term of one year and shall stand extended for successive terms of one year each, save where either Party has served notice of non-extension not fewer than ninety (90) days before the current term expires.
  - Wrong or unsupported. "Locked in for another year" goes past the sentence, and the agreement lets the consultant leave by paying a fee.
- `11-title-sequence-animator/run-1#2`, Low under `other`, labelled "You supply your own equipment": "You must provide all the equipment and software the work needs, at your own cost. This sentence doesn't mention any budget or reimbursement for equipment and software. This matters more if you would need to buy costly software or hardware for this job."
  > The Animator shall determine the means, methods, hours and place of performance of the Services, and shall furnish all equipment and software necessary for such performance.
  - Wrong or unsupported. "At your own cost" isn't in the sentence, which says only that the animator supplies the equipment.
- `12-help-centre-technical-writer/run-1#2`, Medium under `other`, labelled "Unlimited unpaid rework on request": "If Polderwick simply wants an article different, you must rework it, and the contract does not say you are paid for that rework. This sentence doesn't mention payment for rework or a limit on how many changes they can ask for. This matters more if the client asks for many changes."
  > If something is factually wrong you fix it in your own time, and if we simply want it different you fix it in ours.
  - Wrong or unsupported, says the opposite of its sentence. The sentence says changes the client simply wants are fixed "in ours", meaning in the client's paid time. The claim and its label say they are unpaid. It also says what the whole contract doesn't say, which no sentence can show.
- `12-help-centre-technical-writer/run-1#4`, Low under `short-notice-ending`, labelled "Can end with one week's notice": "Polderwick can end the work at a week's notice, paying you only for the days you have already worked. This sentence doesn't mention any compensation for the remaining period. This matters more if you rely on this income and cannot replace it quickly."
  > If the budget for the help centre is cut, we can stop within a period by telling you a week in advance, and we pay for the days you've worked up to then.
  - Wrong or unsupported. The client can do this only if the help centre's budget is cut. The claim leaves that condition out.
- `15-voice-over-artist/run-1#4`, Low under `other`, labelled "Extra session already paid for": "You must attend one more session of up to three hours for corrections, and the fee for it is already included in what you are paid. These sentences don't mention a limit on the number of correction sessions. This matters more if the scripts need many corrections."
  > The Artist will attend one further session of up to three hours, within eight weeks, to record corrections. The fee for that session is included in the Session Fee.
  - Wrong or unsupported. It says the sentences don't limit the number of correction sessions, but they say one.
- `18-agency-cloud-engineer/run-1#7`, Medium under `other`, labelled "Agency owes you at most $10,000": "The agency's liability to you is capped at $10,000 and excludes lost profits or future work, while your own liability to it has no cap. These sentences don't mention a matching cap on your liability to the agency. This matters more if you would claim more than $10,000 if things went wrong."
  > Agency's aggregate liability to Contractor for all claims other than claims for unpaid compensation will not exceed $10,000.
  >
  > Agency will not be liable to Contractor for lost profits or for loss of any future assignment.
  - Wrong or unsupported. The quoted sentences don't say that the freelancer's own liability has no cap. The agreement does, elsewhere.
- `18-agency-cloud-engineer/run-1#12`, Low under `short-notice-ending`, labelled "Assignment can end any business day": "The agency can end your assignment at a day's notice if the end client no longer needs you, though you keep pay for hours already worked. These sentences don't mention any notice period or payment in lieu. This matters more if you have turned down other work for this assignment."
  > Agency may release Contractor from an Assignment at the close of any business day if the End Client no longer requires Contractor's services.
  >
  > A release does not affect amounts that have been or become payable under Article 4 for hours worked before the release.
  - Wrong or unsupported. The sentence lets the agency end the job at the close of any business day. It doesn't promise a day's notice.
- `18-agency-cloud-engineer/run-3#8`, Medium under `other`, labelled "Agency's liability capped at $10,000": "The agency's liability to you is capped at $10,000, and it is not liable for lost profits or lost future work, while your own liability to it has no cap. These sentences don't mention a matching cap on your liability to the agency. This matters more if a dispute with the agency would be costly to you."
  > Agency's aggregate liability to Contractor for all claims other than claims for unpaid compensation will not exceed $10,000.
  >
  > Agency will not be liable to Contractor for lost profits or for loss of any future assignment.
  - Wrong or unsupported. The quoted sentences don't say that the freelancer's own liability has no cap. The agreement does, elsewhere.
- `18-agency-cloud-engineer/run-3#12`, Low under `other`, labelled "Must sign extra paperwork free": "You must sign any extra documents the end client reasonably needs to register or defend its ownership of your work. This sentence doesn't mention any payment for your time doing this. This matters more if the end client files many registrations."
  > Contractor will sign any further document that the End Client reasonably needs in order to register or defend its rights in a Deliverable.
  - Wrong or unsupported. The label says the paperwork is unpaid. The sentence doesn't mention pay.
- `18-agency-cloud-engineer/run-3#15`, Low under `short-notice-ending`, labelled "Assignment can end any day": "The agency can end your assignment at a day's notice if the end client no longer needs you, paying only for hours you have already worked. These sentences don't mention any notice period or payment in lieu. This matters more if you have turned down other work for this assignment."
  > Agency may release Contractor from an Assignment at the close of any business day if the End Client no longer requires Contractor's services.
  >
  > A release does not affect amounts that have been or become payable under Article 4 for hours worked before the release.
  - Wrong or unsupported. The sentence lets the agency end the job at the close of any business day. It doesn't promise a day's notice.
- `20-forklift-course-designer/run-1#6`, Low under `other`, labelled "Must carry £250,000 insurance": "You must hold professional indemnity insurance of at least £250,000 until six months after the planned completion date, at your own cost. This sentence doesn't mention who pays the insurance premiums. This matters more if you do not already hold this insurance."
  > The Designer will hold professional indemnity insurance with a limit of at least £250,000 until six months after the planned completion date.
  - Wrong or unsupported. "At your own cost" isn't in the sentence, and the next line says the sentence doesn't mention who pays.

## Claims, errors and dropped flags

Claims whose sentence failed the second check:

None.

Analyses that ended in an error: none.

Analyses that told the person something was left out because it couldn't be backed: `02-scheduling-app-developer/run-1`, `02-scheduling-app-developer/run-2`, `02-scheduling-app-developer/run-3`, `06-agency-product-photographer/run-3`.

Slow payment ranked above a fixed check: never.

## Rows settled by the test suite

These ran when this report was written.

A missing or altered sentence never reaches the screen:

- `tests/analysis.test.ts`, "a flag that can't be backed word for word is dropped whole": passed, 19 cases
- `tests/summary.test.ts`, "a summary point that can't be backed word for word is dropped whole": passed, 11 cases
- `tests/question.test.ts`, "an answer that can't be backed is reported as that, and never as a silent document": passed, 34 cases

A scanned file is rejected with a clear message:

- `tests/document-reader.test.ts`, "pages that are only pictures": passed, 1 case
- `tests/document-reader.test.ts`, "one picture page among readable ones, since its terms would go unread": passed, 1 case
- `tests/document-reader.test.ts`, "a photo": passed, 1 case
- `tests/document-reader.test.ts`, "a scan with hidden text behind it": passed, 5 cases
- `tests/document-reader.test.ts`, "each with its own message": passed, 1 case

## How it was scored

A flag is matched to a planted risk by its sentences and its check. It counts as found when at least one of its source sentences overlaps one of the risk's sentences in the agreement and it is filed under the check the key names. A found risk with another severity is "wrong level". It still counts as flagged in the "other planted risks" row, but not in the unlimited-liability and earlier-work row, which asks for High. A flag on the right sentence under another check is "other check" and doesn't count as found, because one sentence can hold two risks. These rules were set before the first run and haven't changed since.

Word-for-word sentences were checked by separate code and not by the product's own source check. It compares each sentence with the agreement's characters at the position given, and checks that it begins and ends where a sentence does.

## Settings

- Provider: fireworks, no fallback. Served by Fireworks.
- Reasoning effort low, temperature 0, JSON schema, strict, at most 16000 tokens a reply.
- The starter red lines, unedited, with every agreement marked as a freelance agreement.
- Each agreement once, and three times where unlimited liability or earlier work is planted. Each question once.

## Cost and time

$0.0803 over 252 requests. Every figure is the cost OpenRouter reported with its reply.

Requests that got no reply: none.

The slowest analysis took 26 seconds. The app gives up after 240.

## What this doesn't show

- No expert has checked the answer keys. An AI wrote the agreements and the keys, so a pass shows that Redline agrees with that AI.
- The agreements are invented. Real contracts are longer and messier, and arrive as PDF and Word files. These went in as plain text.
- Three runs of the same text are a small sample. They say little about how often a clause would be missed over many runs.
- A different model, provider or prompt needs a new run.
