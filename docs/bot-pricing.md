# Bot packages: what they cost us, prices and monthly limits

Proposed December 2026 from the bots' code and Anthropic's list prices. **The owner confirms
the prices before the iyzico pricing plans are made** (`scripts/billing/iyzico-plans.mjs`); until
payments are open the Bots tab shows the limits but not the price. The numbers live in
`lib/billing/catalog.ts` (`prices` in euro, `eurTry`, `limits`, `trialLimits`).

## Model prices (Anthropic first-party API, USD per 1M tokens)

| Model | Used for | Input | Output |
| --- | --- | --- | --- |
| Claude Sonnet 5.5 | reading invoices and documents, writing quotes, reports, product copy, grant guides, the brand bots' pages, e-mails, plans and ads | $2.00 | $10.00 |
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
| One website (one call, the page built by code) | Sonnet 5.5 | ~3,000 / ~5,000 | ~$0.06 |
| One set of e-mail flows (up to 17 e-mails, 4 a call) | Sonnet 5.5 | ~12,000 / ~20,000 | ~$0.22 |
| One month's content plan (up to 31 posts, 6 a call) | Sonnet 5.5 | ~15,000 / ~40,000 | ~$0.43 |
| One creative matrix (up to 28 ads, 6 a call) | Sonnet 5.5 | ~10,000 / ~15,000 | ~$0.17 |
| One assistant reply (business settings ~3k, 20 messages of history, 1.3 calls with tools) | Haiku 5.5 | ~5,000 / ~700 per call | ~$0.0011 |
| One knowledge answer (passages from the business's files) | Haiku 5.5 | ~10,000 / ~800 | ~$0.0014 |

Worst cases are bounded: every call reserves `max_tokens` before it runs (engine `Spend`), so
one call can't spend more than its reservation, and the month can't pass the plan's `aiUsd`.

## Packages (monthly, listed in euro, VAT included)

Listed in **euro**, charged in **Turkish lira** (owner's decision, December 2026):
- iyzico's EUR pricing plans accept only cards issued outside Turkey, so Turkish customers must
  be charged in lira (iyzico docs, pricing plan `currencyCode`).
- Decision 32 (Türk Parasının Kıymetini Koruma) keeps contracts between Turkish residents in lira;
  the exemption for software in foreign currency is written for software made abroad, and the
  sources disagree on software made in Turkey. The contract and the invoice are therefore in lira,
  and the euro is the list price the lira is set from. **Have the accountant/lawyer confirm this.**
- Rate: ECB reference 11 December 2026, 1 EUR = 55.41 TRY → `eurTry = 55.4` in
  `lib/billing/catalog.ts`; the lira is rounded to 10 TL (`liraFor`). Review it before launch and
  every quarter: a changed lira price needs a new iyzico plan, and existing subscribers move only
  with notice.
- Model costs are in USD (Anthropic bills in USD); at about 1.15 USD per EUR (an assumption, check
  at launch), $1 ≈ €0.87.

| Package | Bots | List price | Charged | Limits a month | Model cost at full use | Typical use (40%) |
| --- | --- | --- | --- | --- | --- | --- |
| Money matters (`bots-money`) | invoices, collections, quotes, reports, orders (beta) | **€29** | 1,610 TL | 200 documents; spend stop $15 | ≤ $12 ≈ €10.4 | ~€4.2 |
| Customers & team (`bots-people`) | assistant, knowledge | **€19** | 1,050 TL | 2,000 assistant replies, 50 documents; spend stop $8 | ≤ $5 ≈ €4.4 | ~€1.7 |
| Sales & growth (`bots-growth`) | products, grants, reports | **€24** | 1,330 TL | 150 documents; spend stop $12 | ≤ $9 ≈ €7.8 | ~€3.1 |
| Brand & marketing (`bots-brand`) | website, emails, content, creatives | **€39** (proposed) | 2,160 TL | 30 briefs; spend stop $15 | ≤ $13 ≈ €11.3 (30 content plans) | ~€4.5 |
| Free trial (7 days, once) | the chosen package | 0 | 0 | 20 documents, 200 replies; spend stop $2 | ≤ $2 ≈ €1.7 | |

Why these euro prices: the earlier lira proposal (1,490 / 990 / 1,190 TL) at today's rate is
€26.9 / €17.9 / €21.5; each is rounded up to a clean price point (€29 / €19 / €24), which also
gives about 8% room against the lira falling before the next review. Net of VAT (20%), the model
cost at full use stays under ~45% of the net price (€24.2 / €15.8 / €20.0 net).

Per subscriber a month, besides the models: iyzico's commission (about 3% + a fixed fee, per the
owner's iyzico agreement), VAT (20% inside the price: 1,610 TL is 1,342 TL + VAT), and a share of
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

Changing a price or the rate: set it in `lib/billing/catalog.ts`, run `scripts/billing/iyzico-plans.mjs` with the new `price.try` values to make new iyzico pricing plans (an
existing plan's price can't change); existing subscribers stay on their plan until moved.

## The brand package (proposed, December 2026)

The brand bots write long pieces from one brief: a whole page, up to 17 e-mails, a month of
posts, a matrix of ads. A brief counts as one document. At full use (30 briefs, all of them
content plans, the most expensive) the model cost is about $13 ≈ €11.3, under 35% of the net
price (€39 / 1.2 VAT = €32.5); the spend stop ($15) holds it whatever the mix. €39 is a
proposal for the owner to confirm before its iyzico plan is made.
