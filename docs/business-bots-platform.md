# SandyFlow business bots on the platform

Approved direction (December 2026): the eight business bots stop being per-customer installs
and become modules inside a customer's Sandy Labs workspace. A customer picks a bundle or one
service on the site, pays, and sets each bot up themselves through a guided, one-question-per-
screen setup (the way fitness apps ask for height and weight), then connects it to their
own tools. Nothing here is built yet; each external service still needs the owner's approval.

## What exists today and what it becomes

| Today | Becomes |
| --- | --- |
| Eight Python bots, each with its own Streamlit UI and a YAML settings file filled in by us | One multi-tenant **bot engine** (Python, FastAPI) with no UI; settings come from the database |
| Per-customer Docker install (`botlar` menu on our server, one subdomain per customer) | Kept only for customers who want their own server. Everyone else shares the engine |
| Streamlit demos (`bot-demolari` repo) | Sales demos, unchanged |
| YAML settings (`isletme.yaml`, `teklif.yaml`, …) | Answers of the setup flow, stored per workspace as JSON in the same shape the engine already reads |
| `/flow` page lists the bots (`lib/ecosystem/bots.ts`) | Same list drives the workspace: which bots a subscription includes, their setup and their pages |

## Shape

```
Browser ── Next.js (Vercel) ── Supabase (auth, Postgres + RLS, storage)
                │
                └── signed server-to-server calls ──> Bot engine (FastAPI, our VPS, Docker)
                                                         └── Claude API
Visitor's browser on a customer's website ──> Bot engine /chat (public, per-install key)
```

- **Next.js owns** accounts, billing, the setup flow, the bot pages and every permission check.
  It calls the engine with a short-lived token signed with a shared secret
  (`BOT_ENGINE_SECRET`), carrying `workspace_id`, `bot`, `install_id` and the action. The engine
  accepts nothing else, except the public website chat.
- **The engine owns** the bot logic that exists today (invoice reading and checks, report
  analysis and Word output, quote pricing, collections ageing, product copy, grant checklists,
  document search, the customer assistant). Each bot's entry point takes `settings` (the old
  YAML as JSON) plus the input files and returns structured results and output files.
- **State moves to Postgres.** The customer assistant's SQLite tables (customers, messages,
  requests) and the knowledge assistant's index become tables scoped by `workspace_id`; files go
  to Supabase Storage under the workspace's folder (the existing `0002_storage.sql` policies).
- **Spending** goes through the existing reservations (`reserve_usage` / `settle_usage`): every
  engine call reserves its worst-case cost against the workspace's limits first.
- **Long jobs** (a batch of 50 invoices, a grant guide) run as engine background jobs; the page
  polls the job. Requests never wait longer than the host allows.

### New tables (migration `0004_business_bots.sql`: `bot_installs` built; the rest still a draft)

| Table | Holds |
| --- | --- |
| `bot_installs` | `workspace_id`, `bot`, `status` (`setup` · `testing` · `live` · `paused`), `settings` jsonb, `setup_step`, `public_key` (website chat), timestamps |
| `bot_connections` | `workspace_id`, `provider` (`parasut`, `google_drive`, `google_sheets`, `ikas`, `shopify`, `trendyol`, `whatsapp`, `email_inbox`), status, scopes; tokens kept in Supabase Vault, never in a plain column |
| `bot_jobs` | one run of a bot: input file refs, status, result jsonb, output file refs, cost |
| `assistant_contacts`, `assistant_messages_ext`, `assistant_requests` | the customer assistant's conversations, per workspace and channel (`web`, `whatsapp`) |
| `knowledge_chunks` | the knowledge assistant's search index per workspace (BM25 today; pgvector later if needed) |

All with row-level security by membership, as in `0001_foundation.sql`.

## The customer's path

1. **Choose and pay.** On the site: a bundle or SandyFlow alone (existing start flow and
   `plans.ts`). iyzico subscription checkout; the service agreement and the data processing
   addendum are accepted with a checkbox at this step (lawyer-reviewed text first).
2. **Workspace opens** with the bots the subscription includes, each marked "Set up".
3. **Setup flow per bot** (below). Answers save after every screen; leaving and coming back
   resumes at the same question.
4. **Connect** (one screen inside the flow): the ways that need no install are always offered;
   the one-click connections appear as they are built.
5. **Try it**: the bot runs once on the customer's own sample (or ours), they see the result.
6. **Go live.** The bot's page becomes the place they use it.
7. **"Set it up with us"**: a paid option at checkout and on every bot card; books a call and
   gives the Sandy Labs team access to that workspace's setup.

## How a customer gets a bot (decided and built, December 2026)

The path as the site runs it now. Steps that need an outside service say so on screen until
that service is connected; nothing is shown as working before it works.

1. **Choose.** On `/bots` a ready set or their own set ("Build your own set"), or one bot from
   a brand's workspace (Bots → More bots → Set up).
2. **Set up** at `/bots/setup?bots=…` (one question per screen, the start screen's look). What
   the start screen already told us is greeted, not asked. Every typed answer is checked as it is
   typed and again on the server (`lib/bots/setup/validate.ts`, `check.ts`). No account is needed
   for this step: answers are kept on the device.
3. **Keep it in an account** (the setup's last screen, `components/bots/SaveBots.tsx`):
   - accounts not connected: the honest note and "Send to Sandy Labs" (the contact page);
   - signed out: create an account or sign in, then this page comes back with the answers;
   - signed in: pick the brand (theirs, or a new one with the business's name), and each bot's
     answers go to that brand's workspace: `POST /api/workspaces/{id}/bots` → `checkSetup`
     (only the bot's own questions, in their shape, the form's own rules) → `save_bot_install`
     (a new revision; `setup` while answers are missing, `ready` once complete).
   Setups made on a device before signing in are offered again on the workspace's Bots page.
4. **The workspace's Bots page** (`/workspace/{id}/bots`): each bot with its four steps
   (Set up → Connect → Try → Live) as they really stand, "Finish setup"/"Edit setup" (opens the
   flow with the brand's saved answers, `&to={workspace}`), the ways to connect it, and the
   other bots to add.
5. **To the bot engine.** A complete setup is sent to the engine at once when it is connected
   (`lib/bots/engine.ts`, `BOT_ENGINE_URL` + `BOT_ENGINE_SECRET`): a signed, 60-second token
   (`lib/bots/engineToken.ts`) naming the workspace, bot, install, revision and action. Only the
   engine's answer for the current revision (`confirm_bot_engine`) moves a bot to `testing`,
   `live` or `paused`; a newer save waits for its own answer ("Your latest changes wait for the
   engine"). Without the engine every complete setup stays `ready` and the page says so.
6. **Connect, try, go live**: the engine (separate repository `sandy-labs-engine`) takes uploads
   and serves the website chat. A bot the engine took is `testing`; on its card the customer
   presses **Put it to work** (`POST /api/workspaces/{id}/bots/{bot}/state {run:true}` →
   engine `POST /v1/installs/{id}/test`, act "test" → `live`), **Pause** (act "pause" →
   `paused`) and **Resume** (`lib/data/botRunning.ts`, `setEngineState` in `lib/bots/engine.ts`).
   Only the engine's answer changes the status (`confirm_bot_engine`). Working needs the engine to
   hold the latest setup (`engine_revision = revision`) and the plan to hold the bot.
   The engine doesn't know the plan, so the site pauses there every bot whose plan has ended
   (`pauseWithoutAccess`): when the Bots tab opens, after an iyzico notification, and in a daily
   sweep (`GET /api/bots/engine/sweep`, Vercel Cron in `vercel.json`, `Authorization: Bearer
   CRON_SECRET`, 404 otherwise). A canceled subscription keeps its bots until the paid period ends.
7. **The assistant's inbox** (`components/bots/AssistantInbox.tsx`, on the assistant's page,
   `#inbox`; "Requests" on its card): the requests and handovers the website chat took, kept on
   the engine and read through the site (`GET /api/workspaces/{id}/bots/assistant/inbox?show=new|all&before=`
   → engine `GET /v1/installs/{id}/inbox`, act "inbox"), each with how to reach the visitor and the
   end of the conversation; "Mark done" / "Back to waiting" (`POST …/inbox/{request id}` → engine
   `POST /v1/installs/{id}/inbox/{request id}`). The engine's answer is checked before it is shown
   (`lib/bots/inbox.ts`); the visitor's chat session id never leaves the engine. Members only; the plan
   doesn't gate it.

The engine's first call, its contract:

```
POST {BOT_ENGINE_URL}/v1/installs/{install id}/settings
Authorization: Bearer <payload>.<signature>    (HMAC-SHA256, base64url; claims ws, bot, install, rev, act, iat, exp)
{ "workspace_id", "bot", "revision", "lang", "settings" }
→ 200 { "status": "testing" | "live" | "paused", "note"? }
```

The engine verifies the token exactly as `verifyEngineToken` does, checks that the claims match
the path and body, and keeps the settings per install and revision.

## The invoices desk (decided and built, December 2026)

The owner's choice: invoices reach the reader by being uploaded on the site, in the brand's
workspace (`/workspace/{id}/bots/invoices`, `components/bots/InvoiceDesk.tsx`); a forwarding
address may come later as an extra. No e-mail intake to run or secure.

- **Upload**: drop many files at once, choose files, or take a photo on a phone (the camera
  opens). PDF, JPG, PNG, WebP, HEIC or e-Fatura XML, 8 MB a file; the reported type, the
  extension and the file's first bytes must agree (`lib/bots/documents/files.ts`,
  `lib/data/botDocuments.ts`). Each file goes to the workspace's private folder
  `<workspace>/bots/invoices/` and is recorded by `add_bot_document` (0005); the same file twice
  (SHA-256) is said ("already here") and not stored again.
- **Statuses**, as they really are: waiting for the bot engine · in line · reading · read ·
  couldn't be read (the engine's short note). Nothing is shown as read until the engine said so.
- **Read invoices** show supplier, number, date, net, VAT and total, and what the reader noticed
  (`invoiceIssueIds`: duplicate number, VAT or total not adding up, unreadable part, no tax
  number, future date, a VAT rate they don't use).
- **Excel**: "Download as Excel" gives a CSV that Turkish Excel opens as it is (semicolons,
  decimal commas, UTF-8 mark; cells never read as formulas), only invoices really read. A file
  in the format of their accounting software (Paraşüt, Logo, Mikro, Luca) is the engine's job next.

The engine's side of it:

```
POST {BOT_ENGINE_URL}/v1/installs/{install id}/documents
Authorization: Bearer <token, act "document", doc = document id>
{ "workspace_id", "bot", "document_id", "revision",
  "file": { "url" (signed, 15 minutes), "name", "mime_type", "bytes", "sha256" } }
→ 202 (the document becomes "queued")

POST {site}/api/bots/engine/results            (the engine calls the site back)
Authorization: Bearer <token signed by the engine with BOT_ENGINE_SECRET, act "result", doc>
{ "document_id", "status": "reading" | "read" | "failed", "result"?, "note"? }
```

A result is stored only when the token names that very document, its workspace, bot and install,
and the result fits its bot's shape (`resultSchemaFor` in `lib/bots/documents/result.ts`: an invoice's,
or a file's); a read document is never
overwritten by a late failure (`mark_bot_document`). Documents uploaded before the engine runs the
bot are handed to it when the desk is next opened (`sendWaiting`).

## Subscriptions

The free trial and the iyzico subscription for the packages: `docs/billing-iyzico.md`.

## The other bots' connect pages (built, December 2026)

Every bot set up for a brand has a connect page, `/workspace/{id}/bots/{bot}`
(`app/(account)/workspace/[id]/bots/[bot]/page.tsx`), opened from its card on the Bots tab
("Upload your balances", "Website code", …). Nothing on them claims to work before the engine runs
the bot; the one-click connections that come later are named under "Coming later", not offered.

- **Files** (`components/bots/FileDesk.tsx`, words in `lib/bots/documents/copy.ts`), on the same
  table, folder and calls as the invoices desk (the shared parts: `components/bots/DocumentParts.tsx`):

  | Bot | Takes | What we ask for |
  | --- | --- | --- |
  | Collections | XLSX, XLS, CSV | the balances list: customer, amount, due date (contact if any) |
  | Weekly report | XLSX, XLS, CSV | sales and expense files (columns matched with them once) |
  | Product copy | XLSX, XLS, CSV | one row per product, what they know of it; a marketplace export works |
  | Knowledge | PDF, DOCX, DOC, XLSX, XLS, CSV, TXT | procedures, handbook, price lists, technical sheets |
  | Quotes | XLSX, XLS, CSV, PDF, PNG, JPG | the price list, the logo, an earlier quote to follow |
  | Grants | PDF, DOCX, DOC, XLSX, XLS, photos | the programme's guide, company documents (often scanned) |

  The type, extension and first bytes must agree (`lib/bots/documents/files.ts`: zip for XLSX/DOCX,
  OLE for XLS/DOC, plain text with no zero bytes for CSV/TXT). The engine's result for such a file
  (`fileResultSchema`): `rows?`, `pages?`, `summary?` (one line, the customer's language),
  `warnings?` (up to ten short lines) and `output?`, what the bot made from it (`botOutputSchema`):
  `{title, figures[≤12], table{columns≤12, rows≤500}, drafts[≤300] {title, body, phone?, email?},
  notes[≤20]}`, shown under the file (`components/bots/BotOutput.tsx`: the table as a CSV for Turkish
  Excel with a formula guard, each draft copied or opened in WhatsApp / e-mail). Every number is the
  engine's code, the model only matches items and writes words. Results up to 1 MB.
- **Knowledge, asking**: once the bot runs (testing/live), the desk shows "Ask your documents"
  (`components/bots/KnowledgeAsk.tsx`, `POST /api/workspaces/{id}/bots/knowledge/ask`, 120 an hour
  per person, `lib/data/botKnowledge.ts`):

  ```
  POST {BOT_ENGINE_URL}/v1/installs/{install id}/ask   act "ask"
  { workspace_id, bot, revision, question, lang }
  → 200 { answer, found, sources: [{ n, file, part }] }   409 not running · 503 AI off · 429 limit
  POST {BOT_ENGINE_URL}/v1/installs/{install id}/forget   act "forget" (+ doc)
  { workspace_id, bot, revision, document_id } → 200 { forgotten: true }
  ```

  Deleting a knowledge document while the engine holds it asks `forget` first; if the engine can't
  be reached the document stays (`engine_down`), so nothing is answered from a deleted file.
- **Customer assistant** (`components/bots/AssistantConnect.tsx`): the line of code for the website
  and the direct chat link, both served by the engine for this install; until it runs the
  assistant, the page says the code and link appear then (no code that would do nothing):

  ```
  GET {BOT_ENGINE_URL}/v1/installs/{install id}/channels
  Authorization: Bearer <token, act "channels">
  → 200 { "widget_src": "https://…", "chat_url": "https://…" }   (https only, else not shown)
  ```

## The setup flow ("one question per screen")

The fitness-app pattern: one question fills the screen, large answers to tap, a thin progress
line at the top, Back always available, Skip on optional questions, and the next question
slides in. It is the same visual language as the brand start flow (`CreateFlow.tsx`).

- **Questions are data**, not components: `lib/bots/setup/<bot>.ts` lists them, each with an id,
  EN/TR copy, a kind and where its answer goes in `settings`. Kinds: `choice` (tap one),
  `multi` (tap several), `text`, `longText`, `number` (with unit), `hours` (opening hours per
  day), `priceList` (rows of name + price), `faq` (question + answer rows), `file` (logo, price
  list, documents), `connect` (connection cards).
- **Branching**: a question can depend on an earlier answer (`showIf`), so a business that does
  not take appointments is never asked about appointment lengths.
- **Fill from my website**: the first screen of every flow offers to read the customer's site.
  The engine fetches it and drafts answers (name, address, phone, hours, services, prices);
  each drafted answer is shown on its screen marked "from your website" for the customer to
  confirm or change. Nothing is used before they confirm it.
- **Review** at the end: every answer on one page, each with Edit, then "Try it".
- **Motion**: Motion (`LazyMotion` + `m.*`) for the question enter/exit and the progress line;
  reduced motion swaps the slide for a fade. One owner per element, as in CLAUDE.md.
- **Copy**: short questions in the customer's words, one job each; examples under the field
  ("e.g. Mon–Sat 09:00–19:00") instead of long help text.

### Questions per bot (first draft)

Shared opening for every bot (asked once per workspace, reused): business name, sector, city,
website, phone. Bot-specific questions follow.

| Bot | Questions (in order) | Becomes |
| --- | --- | --- |
| Customer assistant | How should it sound? (warm / formal / short and direct) · Opening hours · What do you offer, with prices? · Do you take appointments? → how long, how far ahead · Current campaigns · Common questions (5 suggested by sector, edit) · When should a person take over? (complaints, health questions, price negotiation, anything else) · Your privacy notice link · Where will customers write? (website, a link or QR, WhatsApp later) | `isletme.yaml` |
| Invoice reader | Your company title and tax number · Which accounting software do you use? (Paraşüt, Logo, Mikro, Luca, other) → the export columns follow · Which VAT rates do you use? · How should invoices reach us? (upload, forward to your own address) | `ayarlar.yaml` |
| Collections | Company title, phone, IBAN, bank · Default payment term (days) · Who signs the reminders? · Tone of the first, second and final reminder (pick for each) · Where does your receivables list come from? (Excel upload, Paraşüt later) | `tahsilat.yaml` |
| Quotes | Company details for the letterhead (title, address, tax office and number, IBAN, signer) · Logo · Quote number prefix · Validity (days) · Currency · Standard terms (delivery, payment, warranty: suggestions to tick) · Your price list (upload or type) | `teklif.yaml` |
| Weekly report | Company title · Who is the report for? · Weekly or monthly · Which day should it arrive, to whom? · Alert me when a product drops by more than … TL · Your sales and expenses file (upload; column matching screen) | `rapor.yaml` |
| Knowledge assistant | Company name · Upload your procedures, price lists, regulations · Five questions your team asks most (used as examples) | `bilgi.yaml` + index |
| Product copy | Brand name · Tone (pick + example) · Where do you sell? (own store, Trendyol, Hepsiburada, …) → length rules follow per marketplace · Words you never use · Closing line (e.g. shipping promise) · Write in English too? | `icerik.yaml` |
| Grant applications | Who prepares the applications? (your firm's name) · Your default company details (sector, NACE, city, founding year, staff, turnover) | `tesvik.yaml` |

## Connections

| Bot | No install needed (from launch) | One-click connection (later) |
| --- | --- | --- |
| Customer assistant | One line of code for the website, a direct chat link / QR | WordPress, ikas, Shopify apps; WhatsApp through Meta Embedded Signup (needs Sandy Labs approved as a Meta Tech Provider; customers then pay Meta for messages themselves) |
| Invoice reader | Upload; a personal forwarding address (`<id>@in.sandylabs…`) | Paraşüt (OAuth 2.0): read invoices saved straight into Paraşüt |
| Collections, Weekly report | Excel upload | Paraşüt, Google Sheets |
| Knowledge assistant | Upload | Google Drive / OneDrive folder |
| Product copy | Excel upload | ikas, Shopify, Trendyol (push titles and descriptions) |
| Quotes, Grant applications | Upload | Paraşüt (quotes) |

## Order of work

1. **This document** (done) and the owner's go-ahead on it.
2. **Supabase connected** (`docs/supabase-setup.md`); accounts and workspaces working for real.
3. **Setup flow UI** with the question data for all eight bots, saving to `bot_installs`.
   Can be built and tested before the engine exists (answers are just saved). Built (December
   2026): all eight bots, a set as one flow at `/bots/setup`, answers on the device per bot until
   accounts are connected, then a note to Sandy Labs. With accounts connected the setup is saved
   to the brand's workspace (`bot_installs`, 0004) and shown on its Bots page; file uploads next.
4. **Bot engine**: the site's side is built (signed calls, `confirm_bot_engine`, honest
   states); on the engine's side, the existing bot code behind FastAPI, reading settings from the database,
   signed calls only, deployed on the VPS. Customer assistant (website chat) and invoice reader
   first, then the rest.
5. **Bot pages in the workspace** (upload, results, downloads, the assistant's inbox).
6. **iyzico** subscriptions once prices are set; subscription status gates the bots.
7. Connections: Paraşüt, Google, e-commerce; the Meta Tech Provider application started early
   because Meta's review takes weeks.

## Rules

- A bot shows as working only when it works; unconnected connections say so.
- Settings and files never leave the workspace they belong to (RLS, per-workspace storage paths,
  every engine query filtered by `workspace_id`).
- The bot code stays out of this repo; this repo holds the questions, the pages and the calls.

## The order suggestion bot (beta, built, December 2026)

The thirteenth bot, in "Money matters" (owner's brief, December 2026). From a wholesaler's or
shop's real sales history, stock, orders on the way and product settings it works out, product
by product, how much to order this month, and shows every step. It never invents a figure: with
too little data it says so and suggests nothing.

- **Setup** (`lib/bots/setup/orders.ts`): usual lead time, minimum order, units in a case,
  service level 90/95/98% (z 1.28/1.65/2.05), a deliberate increase % (its own column).
- **The desk** (`/workspace/{id}/bots/orders`, `components/bots/OrderDesk.tsx`): four files
  (sales and stock needed; on the way and product settings optional), Excel (.xlsx) or CSV from
  Logo, Mikro, Netsis or anything else, read **in the browser** (`lib/bots/orders/sheet.ts`,
  `xlsx.ts` on fflate; an old .xls is asked to be saved as .xlsx). Each column is matched to what
  it holds (`columns.ts`: guessed from Turkish and English names, corrected by hand). Columns
  about people (customer, phone, address, tax no…) are never read and never sent. The sales are
  summed per product and month in the browser (`aggregate.ts`), so the document sent is one small
  JSON (`sandy-orders-v1`, type json in `documents/files.ts`) through the usual document calls.
- **The engine** (`engine/bots/orders/` in the engine repo): 24+ months → seasonal index (the
  product's own when it sold in ≥ 20 of 24 months or its two years correlate ≥ 0.6, else the
  shop's) × the deseasonalised mean of the last 3 months; 12–23 months → the last 3 months
  weighted 3:2:1, "season not taken into account"; under 12 → "not enough data". Months with no
  sales across the whole shop are left out as gaps. Safety stock = z × σ (deseasonalised) ×
  the lead time's season × √(LT/30); need = expected sales over LT + 30 days + safety; order =
  need − on hand − on the way, at least 0, rounded up to the minimum and the case. Flags: not
  selling (6 months, with its value), at risk, too much (> 3 months, with value), not in the stock
  file, late delivery, returns. Backtest: the last 3 months hidden and forecast, WAPE against
  simply repeating the 3 months before, shown as it is. A short note (≤ 5 lines) by the model,
  every number in it checked against the table (lines with others are dropped).
- **The result** (`lib/bots/orders/result.ts`, `components/bots/OrderResult.tsx`): totals,
  the note, what to check, the backtest, the table with filters and "Why this much?" for every
  product, an Excel download written in the browser. "Beta" everywhere.
- Synthetic test data: the engine's `engine/bots/orders/sample.py` (a 24-month wholesaler),
  dumped to `tests/unit/fixtures/orders/`; preview `/studio/orders`. Migration `0010_order_bot.sql`.

## The brand bots (built, December 2026)

Four more bots, asked for by the owner: the website maker, e-mail flows, the content planner
and the creative matrix. They are set up like the others (`lib/bots/setup/{website,emails,content,creatives}.ts`,
their `toSettings` keys match `engine/bots/<bot>.py` in the engine repo) and they work on the
same desk as the file bots (`FileDesk`): a note typed in the brief box ("Make it") is uploaded
as a `.txt` file and read like any document; a PDF, Word or (e-mails) a sheet can be dropped
instead. The engine answers with an ordinary bot output (`lib/bots/documents/result.ts`):

| Bot | What comes back |
| --- | --- |
| Website maker | `index.html` as a draft with `file` (download, sandboxed preview: no scripts, escaped words), the page's texts, SEO checks |
| E-mail flows | the chosen flows (welcome 3, cart 3, after purchase 3, running low 2, win-back 2, newsletter 1, campaign 2), each checked for spam signs; the sender domain's SPF, DKIM, DMARC and MX read from DNS, with the records to add; an unsubscribe line and İYS note |
| Content planner | the month (named in the note, else the next): a row per post (date, platform, format, pillar, idea, hook), a draft per post (edit, words to say, shots, caption, hashtags), the month's shoot days |
| Creative matrix | audiences × angles, a format each; hook, headline (≤40), text (≤125), visual, call to action, hypothesis; flagged claims and lengths |

Nothing is published or sent: the customer downloads, copies or pastes. Publishing, sending
and scheduling are named on each desk as "later". Migration `0008_brand_bots.sql` admits the
four ids and raises a stored result to 1 MB. Package: "Brand & marketing" (`bots-brand`,
docs/bot-pricing.md).
