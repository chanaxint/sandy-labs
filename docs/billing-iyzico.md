# Bot subscriptions with iyzico

Built December 2026, **not connected**: no iyzico account or key is set and nothing has
been charged. Prices and limits are still to be decided by the owner, so none appear anywhere.

## What the customer sees

On their brand's Bots tab (`/workspace/{id}/bots`, section `#plan`, `components/billing/BotPlan.tsx`):

1. **No subscription.** The three packages (`lib/billing/catalog.ts`, from `lib/site/botPackages.ts`),
   each with **"Try free for 7 days"**.
2. **Free trial** (owner's decision: 7 days; no card for now, see "Open decisions"). It is given once per person and once per brand
   (`billing_trials`). The page shows "N days left, until <date>, nothing is charged".
   About a day before it ends, the daily sweep e-mails the brand's owners once (`lib/data/trialReminders.ts`,
   0007 `claim_trial_reminder`): the end date, that the bots pause and nothing is charged, and either
   "subscribe on the Bots tab" (payments open) or "write to us". Needs Resend (`RESEND_API_KEY`, `EMAIL_FROM`).
3. **Subscribe** appears on a package only when all of these hold:
   - its price is set in `catalog.ts`;
   - the iyzico keys are set;
   - its pricing plan is in `IYZICO_PRICING_PLANS`.

   Until then the page says paid plans open at launch.
4. **The subscribe page** (`/workspace/{id}/bots/subscribe?offer=…`, `components/billing/Subscribe.tsx`)
   works in two steps:
   - First it asks for the billing details iyzico needs: name, surname, mobile, T.C. identity
     number (checksum checked), city and address. These go to iyzico only and are **never stored**
     by us.
   - Then iyzico's own card form appears on the page. Its script is allowed on this page only
     (`next.config.ts`, `https://*.iyzipay.com`). Sandy Labs never sees the card.
5. **Back from iyzico**, the page says what happened:
   - **Paid:** "Subscribed: <package>, renews on <date>". The brand's owner can change the card
     or cancel.
   - **Payment failed:** "The last payment didn't go through" (the bots pause), with "Change card"
     first.
   - **Ended or canceled:** "Your subscription has ended", and they can subscribe again.
6. **Change card** (owners; `/workspace/{id}/bots/card`, `components/billing/CardUpdate.tsx`):
   "Open iyzico's card form" opens iyzico's card-update form for the subscription on the page
   (the same CSP opening as the subscribe page, on this page only). If a charge is waiting,
   iyzico tries it with the new card. Back from iyzico (`/api/billing/iyzico/card?w=<brand>`),
   the subscription is read again from iyzico's API and the Bots tab says so (`?billing=card`).
7. **Payment history** (on the plan, for a brand iyzico holds a subscription for): opened, it
   reads the subscription's orders from iyzico (`GET /api/workspaces/{id}/billing/history`,
   `lib/billing/charges.ts`) and lists each period, its amount and whether it was paid. Nothing
   about them is stored here, and no card or payment id is shown.

## Which bots work

`botsWithAccess` (`lib/billing/status.ts`) gives the package's bots while the brand is:

- in its trial (until `trial_ends_at`);
- paid: iyzico ACTIVE, or PENDING (iyzico holds the card before the first charge).

A canceled subscription keeps its bots until the end of the period already paid for (the plan
says "Canceled: your bots work until <date>"; a new subscription is refused until then, so the
same days are never paid twice). After a failed charge, the end of the trial, that date or an
expiry, a brand gets **none**, and its bots are paused at the engine (`pauseWithoutAccess`,
docs/business-bots-platform.md step 6).
There is no grace period; the owner may decide to add one.

The engine is only sent settings and documents for bots with access (`botsAllowed` in
`lib/data/billing.ts`, used by `lib/data/bots.ts` and `lib/data/botDocuments.ts`). One exception:
while payments aren't open (no iyzico keys) and `SANDY_PENDING_ACCESS` is `preview` (the default),
every bot is allowed, as with the service plans.

## The path, and what is trusted

```
Bots tab ─ "Try free" ─▶ POST /api/workspaces/{id}/billing/trial      start_bot_trial (0006)
         ─ "Subscribe" ─▶ /workspace/{id}/bots/subscribe
                          POST /api/workspaces/{id}/billing/checkout  ─▶ iyzico POST /v2/subscription/checkoutform/initialize
                          ◀─ iyzico's form (checkoutFormContent), token kept in billing_checkouts
customer enters the card on iyzico's form ─▶ iyzico POSTs `token` to /api/billing/iyzico/callback
callback ─▶ iyzico GET /v2/subscription/checkoutform/{token}  (the result is read from iyzico,
            the posted fields are not believed; the plan must be the one we opened it for)
         ─▶ record_bot_subscription (0006) ─▶ 303 to the Bots tab (?billing=done|failed)
iyzico notification ─▶ POST /api/billing/iyzico/webhook ─▶ GET /v2/subscription/subscriptions/{ref}
                                                         ─▶ sync_bot_subscription
Bots tab opened, last check over an hour ago ─▶ the same read (a missed notification is caught)
"Cancel" (owner) ─▶ POST /api/workspaces/{id}/billing/cancel ─▶ iyzico …/subscriptions/{ref}/cancel ─▶ read back
"Change card" (owner) ─▶ /workspace/{id}/bots/card ─▶ POST /api/workspaces/{id}/billing/card
                         ─▶ iyzico POST /v2/subscription/card-update/checkoutform/initialize/with-subscription
                         customer enters the new card ─▶ /api/billing/iyzico/card?w=… ─▶ read back
"Payment history" opened ─▶ GET /api/workspaces/{id}/billing/history ─▶ iyzico GET …/subscriptions/{ref}
```

- **The webhook body is only a hint.** We could not read iyzico's documentation from this
  environment, and its SDKs don't show how subscription notifications are signed. So the site
  verifies nothing in the body: it takes the subscription reference (`subscriptionReferenceCode`
  or `referenceCode`), asks iyzico's API for that subscription, and stores what iyzico answers.
  A forged call can make us ask iyzico, nothing more.
- **Our signature on calls to iyzico** is IYZWSv2, made as iyzico's official SDKs make it
  (`lib/billing/iyzicoAuth.ts`). A unit test pins it to the exact value `iyzipay-node` 2.0.71 gives.
  - GET calls are signed over the path alone, as `iyzipay-java` does. `iyzipay-node` adds `{}`.
  - **Check one GET in the sandbox first**, because the two SDKs differ here.
- **iyzico status → ours** (`fromIyzicoStatus`):

  | iyzico | ours |
  | --- | --- |
  | ACTIVE | active |
  | PENDING | pending |
  | UNPAID | past_due |
  | MERCHANT_SUSPENDED | suspended |
  | CANCELED, UPGRADED | canceled |
  | EXPIRED | expired |

- **The paid period's end** is the latest successful order's `endPeriod`, else the subscription's
  `endDate`. iyzico dates come as epoch milliseconds or text; both are read.
- **The billing database** (`db/migrations/0006_billing.sql`, tests in `scripts/db/billing-test.sql`):
  - one live subscription per brand;
  - a trial row becomes the paid row when the checkout is confirmed;
  - a confirmation is idempotent;
  - a paid subscription can't be replaced by a second one (cancel first);
  - members read their brand's subscription; the trial and checkout records are server-only.

## Setting up iyzico (the owner's steps)

1. Open an iyzico merchant account (it needs the company's details). Ask iyzico to enable
   **Subscription (Abonelik)** for the account. Sign in to the **sandbox** panel first.
2. Confirm the monthly prices (listed in euro, charged in lira; `docs/bot-pricing.md`, already in
   `lib/billing/catalog.ts`; change the euro prices or `eurTry` there if you decide otherwise) and
   write the lira amounts in a small file: `{"bots-money": 1610, "bots-people": 1050, "bots-growth": 1330}`.
3. Make the packages in iyzico:

   ```
   IYZICO_API_KEY=… IYZICO_SECRET_KEY=… node scripts/billing/iyzico-plans.mjs prices.json
   ```

   It creates one product and one monthly pricing plan per package, with no trial on the plan
   (our trial needs no card). It prints `IYZICO_PRICING_PLANS=…`.
4. Set on the server (never in git):
   - `IYZICO_API_KEY` and `IYZICO_SECRET_KEY`;
   - `IYZICO_BASE_URL` (sandbox first);
   - `IYZICO_PRICING_PLANS`;
   - `NEXT_PUBLIC_SITE_URL`, which the callback address is built from.
5. In iyzico's panel, set the notification (webhook) address to
   `https://<site>/api/billing/iyzico/webhook`.
6. Apply `db/migrations/0006_billing.sql` and `0007_trial_reminder.sql` to Supabase.
7. Try the whole path in the sandbox:
   - a trial;
   - a subscription with iyzico's test cards;
   - a failed card, then "Change card" with a working one (iyzico should charge it);
   - the payment history;
   - a cancellation.

   Watch the page follow each one. Only then switch to production: production keys,
   `https://api.iyzipay.com`, and `iyzico-plans.mjs … --live` for the production plans.

## Open decisions (the owner's)

- Prices and each package's limits (how many invoices, documents, conversations).
- A card at the start of the trial. Today there is none. iyzico can also run the trial itself
  (`trialPeriodDays` on the pricing plan, card taken at the start); switching means opening the
  checkout at the trial's start instead.
- A grace period after a failed charge (today none).
- Custom bot sets ("Build your own set") are not sold yet: a pricing plan has one fixed price.
- Invoices (e-Arşiv) for each charge: iyzico takes the payment, not the invoicing.

## Paid by hand (until iyzico is connected)

Owner's choice (December 2026): bots are sold one to one, paid by bank transfer and invoiced
by hand. Migration `0014_manual_access.sql`; the call team's manager does it on
`/internal/customers` (`components/internal/CustomerAccess.tsx`, `lib/internal/customers.ts`,
`/api/internal/customers`):

- Every brand that signed up is listed with its owner's e-mail, where its bots stand (no plan,
  free trial until…, trial ended, paid by transfer until…, iyzico) and the bots it set up.
- "Open bots": a package (or bots one by one: a set of its own, `bots-custom`, whose limits are
  those of every package it touches, added up, `customLimits`), a last day (today to 400 days
  ahead; +1/+3/+6/+12 months, run on from the paid day when extending) and a note (invoice
  number, amount). `grant_bot_access` ends a running trial and writes one live row: status
  `active`, provider `manual`, `current_period_end` the end of that day in Istanbul. Saving
  again updates that row. "End now" (`end_bot_access`) closes it.
- Saving tells the engine at once: bots left out of the set are paused and the brand's new
  monthly limits are sent (`pushLimits` in `lib/data/botRunning.ts`: one install's own
  settings again, at the revision the engine holds, so nothing else changes). "End now" pauses
  them at once. The nightly sweep sends every running brand's limits again too.
- The site treats a manual row as ended once that moment passes (`standing`), so the nightly
  sweep pauses its bots at the engine; nothing has to be done on the day. A brand paying
  through iyzico is never touched here (55000).
- The customer's plan says "Paid by transfer, open until …" with no cancel button and no card.
- For a real launch set `SANDY_PENDING_ACCESS=none` on the server: otherwise, while iyzico isn't
  connected, every brand gets every bot (with the trial's limits).

### Notices and the hourly sweep (0015)

The sweep runs every hour (the server's cron, the engine repo's `server/sweep.sh`), so a plan
paid by hand stops within an hour of its last day. It also sends, once each (`claim_bot_notice`,
`lib/data/notices.ts`, words in `lib/billing/noticeEmails.ts`), to the brand's owners and a copy
in Turkish to `CONTACT_TO_EMAIL`:

- **80% of the month used**: the engine's count (`GET /v1/installs/{id}/usage`, act "usage",
  `getUsage`), the nearer of AI spend and assistant replies to its limit; once a month.
- **Paid time ending**: a plan paid by hand ending within three days; once per last day, so an
  extension brings a new one.

When a brand's month runs out, the website assistant no longer says "a short technical
problem": it asks the visitor for a name and a phone number or e-mail and keeps them as a
request in the brand's inbox (engine `answer_offline`), with no model call.
