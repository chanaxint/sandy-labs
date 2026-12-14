# Bot packages: what they cost us, prices and monthly limits

Proposed December 2026 from the bots' code and Anthropic's list prices. **The owner confirms
the prices before the iyzico pricing plans are made** (`scripts/billing/iyzico-plans.mjs`); until
payments are open the Bots tab shows the limits but not the price. The numbers live in
`lib/billing/catalog.ts` (`prices`, `limits`, `trialLimits`).

## Model prices (Anthropic first-party API, USD per 1M tokens)

| Model | Used for | Input | Output |
| --- | --- | --- | --- |
| Claude Sonnet 5.5 | reading invoices and documents, writing quotes, reports, product copy, grant guides | $2.00 | $10.00 |
| Claude Haiku 5.5 | the website assistant, knowledge answers | $0.10 | $0.50 |

Source: the Claude API model table dated 2026-11-03, the same table as `lib/ai/pricing.ts` and
the engine's `engine/spend.py`. Thinking tokens are billed as output.

## What one piece of work costs (estimates from the engine's calls)

| Work | Model | Tokens (in / out, incl. thinking) | Cost |
| --- | --- | --- | --- |
| One invoice page read (photo or PDF page, system prompt + tool) | Sonnet 5.5 | ~4,000 / ~2,500 | ~$0.033 |
| One invoice document (average 1.5 pages) | Sonnet 5.5 | | ~$0.05 |
| Collections list, report, quote or grant document read and written | Sonnet 5.5 | ~10,000 / ~4,000 | ~$0.06 |
| One product's copy | Sonnet 5.5 | ~3,000 / ~2,000 | ~$0.03 |
| One assistant reply (business settings ~3k, 20 messages of history, 1.3 calls with tools) | Haiku 5.5 | ~5,000 / ~700 per call | ~$0.0011 |
| One knowledge answer (passages from the business's files) | Haiku 5.5 | ~10,000 / ~800 | ~$0.0014 |

Worst cases are bounded: every call reserves `max_tokens` before it runs (engine `Spend`), so
one call can't spend more than its reservation, and the month can't pass the plan's `aiUsd`.

## Packages (monthly, TRY, VAT included)

Planning rate: 1 USD = 45 TRY (recheck at launch; the margins below hold up to ~60 TRY).

| Package | Bots | Price | Limits a month | Model cost at full use | Typical use (40%) |
| --- | --- | --- | --- | --- | --- |
| Money matters (`bots-money`) | invoices, collections, quotes, reports | **1,490 TL** | 200 documents; spend stop $15 | ≤ $12 ≈ 540 TL | ~215 TL |
| Customers & team (`bots-people`) | assistant, knowledge | **990 TL** | 2,000 assistant replies, 50 documents; spend stop $8 | ≤ $5 ≈ 225 TL | ~90 TL |
| Sales & growth (`bots-growth`) | products, grants, reports | **1,190 TL** | 150 documents; spend stop $12 | ≤ $9 ≈ 405 TL | ~160 TL |
| Free trial (7 days, once) | the chosen package | 0 | 20 documents, 200 replies; spend stop $2 | ≤ $2 ≈ 90 TL | |

Per subscriber a month, besides the models: iyzico's commission (about 3% + a fixed fee, per the
owner's iyzico agreement), VAT (20% inside the price: 1,490 TL is 1,242 TL + VAT), and a share of
the fixed costs (site hosting, Supabase, the engine's server, e-mail), which falls as subscribers
grow. At full use a package still keeps more than half its net price; at typical use about 80%.

Why these numbers:
- The documents limit is what a small business handles in a month (a shop's 100–200 purchase
  invoices) with room to spare, and the model cost of a full month stays under ~45% of the net price.
- The assistant's replies are cheap (Haiku), so 2,000 a month is generous (about 65 a day); the
  engine's per-install daily cap (`ENGINE_CHAT_DAILY_PER_INSTALL`, 500) still guards a single day.
- The spend stop (`aiUsd`) sits above the expected full-use cost: it only stops runaway use
  (unusually long files, retries), never normal work.

## Where each limit is kept

- Documents: the site counts the brand's uploaded files since the 1st of the month (Istanbul
  time) before taking a new one (`addDocument`, error `monthly_limit`).
- Assistant replies and the spend stop: the engine, from the `limits` the site sends with a bot's
  settings and with each "Put it to work" (`engineLimits`); months in Istanbul time.
- In the preview (payments not open, every bot allowed) the trial's limits hold.

Changing a price: set it in `lib/billing/catalog.ts` and make a new iyzico pricing plan (an
existing plan's price can't change); existing subscribers stay on their plan until moved.
