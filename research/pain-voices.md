# Redline research: Who has this pain (Agent 1) - pain voices

## Method note
- Searches used: 7 successful web searches (plus 2 rejected because reddit.com is blocked for the search tool). Cap was 12.
- Pages read: 15 fetch attempts (cap reached). Only 7 loaded; 8 failed (HTTP 402/403 or other).
- Sources tried: Reddit (NOT reachable: search domain blocked, and no Reddit thread surfaced via general search), Hacker News, Product Hunt, Adobe Community forum, DEV Community, Indie Hackers (403), BiggerPockets (403), TeamBlind (402), JustAnswer (403), terms.law forum.
- Caveat: WebFetch returns text through a summarizing model. Quotes below are what it returned as verbatim; I could not independently confirm them character-for-character. Spot-check before using publicly.
- Stopped at the page cap with 5 findings, short of the 8 target. Findings are thin and mostly mild; see gaps.

## Findings

### 1. Freelancer, non-compete buried in a freelance contract (Product Hunt)
- Quote: "I signed a freelance contract with a non-compete clause buried deep in the fine print." / "I didn't catch it." / "It cost me a major client and months of frustration."
- URL: https://www.producthunt.com/p/introduce-yourself/i-got-burned-by-a-contract-i-didn-t-read-so-i-built-an-ai-to-read-them-for-me
- Who: Ahmed Alstaty, freelancer who then built an AI contract reader. Note: a competitor/founder post, so it carries a self-promotion bias.
- Contract type: freelance services contract.
- Term: non-compete.
- Consequence: lost a major client, months of frustration. No dollar figure.

### 2. Consumer, undisclosed early cancellation fee on a software subscription (Adobe Community)
- Quote: "I have cancelled and now I owe 10 months worth of cancellation fees" / "The price for the cancellation fee was never mentioned to me at any stage of cancelling the subscription."
- URL: https://community.adobe.com/questions-617/i-got-caught-out-by-the-cancellation-policy-565558
- Who: trainee teacher, consumer; bill had risen to $73/month after the intro price ended.
- Contract type: annual software subscription.
- Term: early termination fee (about ten months of fees).
- Consequence: owed roughly 10 months of fees (about $73/month was the stated bill; no total given). Later: "A customer service rep has said that the termination fee will be waived in this instance." So the cost was avoided here.

### 3. Employee, IP/confidentiality clause forced a state move (Hacker News)
- Quote (btilly, Jun 21 2025): "I moved from New York to California a bit over 20 years ago in large part because I personally encountered this"
- Context quote from the original poster (throwarayes): "Some companies take an extremely broad interpretation of IP confidentiality" ... "So beware and read your employment agreement carefully."
- URL: https://news.ycombinator.com/item?id=44338562
- Who: software employee (commenter).
- Contract type: employment agreement (IP ownership/confidentiality).
- Term: broad IP claim over work/ideas.
- Consequence: relocated across the country. No dollar figure. The page does not say the person failed to read the clause, only that they ran into it.

### 4. Consumer, gym membership notice period not checked (Hacker News, mild)
- Quote (tedunangst): "Overall, I had to mail a letter and pay for an extra month's membership (and a stamp), but it wasn't that bad." / "Supposedly my contract required 60 days notice, I didn't care enough to check."
- URL: https://news.ycombinator.com/item?id=4436101
- Who: consumer, Gold's Gym member.
- Contract type: gym membership.
- Term: 60-day cancellation notice, cancel by mail.
- Consequence: one extra month (about $30) plus a stamp. The poster says it was minor. Useful as evidence that low-stakes contracts get skipped, not as evidence of severe pain.

### 5. Freelancer, near miss on pre-existing IP clause (DEV Community)
- Account (paraphrase of page; not a direct quote): Varun Krishnan, freelance full-stack developer, found a clause saying "anything I brought into the project including tools, libraries, and code" would become the client's property. (The phrase in quote marks is as returned by the fetch tool.) He did not sign; he asked for an amendment, the client reacted defensively, and he walked away.
- URL: https://dev.to/not_varunkv/the-contract-clause-that-almost-cost-me-my-entire-codebase-j9d
- Who: freelance developer.
- Contract type: software project contract.
- Term: IP assignment covering pre-existing materials.
- Consequence: no code lost; he lost the project income. This is a caught-it-in-time case, not harm from missing it.

## Patterns (grounded only in the findings above)
- The terms people name are cancellation/termination fees (2, 4), non-compete (1) and IP ownership (3, 5). Each of these was a single clause.
- Stated costs are mostly non-monetary or small: lost client (1), a relocation (3), about one month of fees (4). No dollar figure above $73/month appears, and finding 2 was waived on appeal.
- Two people said outright they did not catch or check the clause (1, 4). In 2 the fee was never disclosed at cancellation. One person (5) caught it and negotiated, then lost the deal anyway, so reading did not remove the cost.
- The one explicit "I built a tool because I got burned" voice (1) is from a competitor-type founder, so it is weak evidence of demand from ordinary users.

## Could not find / gaps
- No Reddit posts at all (r/legaladvice, r/freelance, r/smallbusiness, r/Tenant, r/personalfinance). The search tool refused reddit.com and general searches did not return Reddit threads. This is the biggest gap.
- No verified first-person tenant lease story. Search snippets pointed to TeamBlind and BiggerPockets auto-renewal threads, but those pages returned 402/403 and I did not read them, so I did not include them.
- No small-business owner story (personal guarantee, auto-renewal) with a real dollar cost. The terms.law "auto-renewal trapped me in 3-year deal" threads (about $136,000 in dispute) are explicitly labelled fictional illustrative scenarios and were excluded.
- No Terms of Service harm story.
- Indie Hackers threads (403) and JustAnswer gym question (403) were not readable.
- Nothing quantifying how common the pain is; these are anecdotes only.
