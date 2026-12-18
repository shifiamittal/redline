# Redline

Redline reads a freelance contract and points out the clauses that could cost you money, work or future income. Every warning quotes the exact sentence it came from, so you can check it yourself.

Try it at https://redline-cf3j.vercel.app. It's free, and the front page shows a sample analysis of an invented contract before you sign in.

## What it does

- Summarises the contract in plain English.
- Flags risky clauses and ranks them High, Medium or Low.
- Drafts a counter-offer for each flag.
- Answers questions using only the contract, and says so when the contract doesn't answer.
- Checks against your own red lines, meaning the terms you won't accept. You can edit the list.
- Saves a contract to your library if you ask it to.

You can upload a PDF or Word file, or paste the text. Files are read in your browser and never stored. The text goes to an AI provider for analysis, and Redline keeps it only if you save it to your library.

## How far to trust it

Before a flag, summary point or answer is shown, code checks that its quoted sentences are in the contract word for word. If they aren't, it isn't shown. This proves the sentence is there, but the AI can still misread it or miss a risk.

We tested it on 20 invented agreements on 12 December 2026:

| Test | Result |
|---|---|
| Claims shown with a source sentence found word for word | 789 of 789 |
| Planted unlimited-liability and loss-of-earlier-work clauses flagged High | 45 of 45 |
| Other planted risks flagged | 40 of 42 |
| Unanswerable questions correctly met with "it does not say" | 74 of 77 (target: all) |
| Reasonable agreements with no High flags | 3 of 5 (target: all) |

The last two missed their targets. Three other tests need a person to judge them, and that hasn't been done yet. The analysis has changed since this run. See the [full results](evaluation/RESULTS.md), the [later retest](evaluation/follow-up/RESULTS.md) and the [known problems](FINDINGS.md).

## Limits

- Redline is not a lawyer and doesn't give legal advice.
- It is tuned for freelance agreements in English. It will analyse other documents, such as a lease, but tells you to rely on the result less.
- It rejects scanned or image-only files.
- It refuses contracts over 60,000 characters, which is about 20 pages.

## Run it on your computer

You need Node.js 22.18 or newer and an [OpenRouter](https://openrouter.ai) API key. Analysing a contract costs a small amount of OpenRouter credit.

```
git clone https://github.com/shifiamittal/redline.git
cd redline
npm ci
cp .env.example .env.local
```

Fill in the two OpenRouter settings in `.env.local`, then start it:

```
npm run dev
```

Open http://localhost:3000. Without Supabase you can analyse contracts, but the library and saved red lines need accounts.

### Settings

| Name | What it is |
|---|---|
| `OPENROUTER_API_KEY` | Your OpenRouter key. Keep it secret |
| `OPENROUTER_MODEL` | The model to use. The tests above used `z-ai/glm-5.3-flash` |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project's address |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase project's public key |

Set both Supabase values or neither. A deployed site needs all four settings. Never commit `.env.local`.

### Turn on accounts

1. Create a [Supabase](https://supabase.com) project and add its two settings to `.env.local`.
2. In the Supabase SQL editor, run the two files in `supabase/migrations/` in date order, red lines first.
3. In the project's authentication settings, turn on email confirmation and set the minimum password length to 8.
4. Allow `/sign-in` and `/reset-password` on your site's address as redirect URLs, for example `http://localhost:3000/sign-in`.
5. Restart `npm run dev`.

## Tests

| Command | What it does |
|---|---|
| `npm test` | Runs the automated tests. They need no API key and cost nothing |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run smoke` | Sends two invented contracts to the real model. Costs a little |
| `npm run evaluate` | Shows what an evaluation run would do. It spends money only if you [give it a limit](evaluation/README.md#running-it) |
| `npm run eval` | Runs nine invented documents that aren't freelance agreements, such as a phone plan, through the real model. A side check. Costs about a cent. See [other documents](evaluation/README.md#other-documents) |

## More detail

- [PRD.md](PRD.md): what Redline is meant to do, and the targets it's tested against
- [docs/adr/](docs/adr/): the main decisions and why they were made
- [CONTEXT.md](CONTEXT.md): what the terms used in this project mean

This repository is public. Use only invented contracts in tests and examples, never real ones.
