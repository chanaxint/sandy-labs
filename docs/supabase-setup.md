# Supabase setup (for the owner, when accounts go live)

Step by step for connecting the site to a new Supabase project on the **free plan**, in an
**EU region**. Nothing here has been done yet: no project exists, and no keys are in the
repository. Until the environment variables below are set, every account feature shows an
honest "not connected yet" state.

Menu names in the Supabase dashboard move from time to time; if one is not where this
says, search the dashboard for the setting's name.

## 1. Create the project

1. Sign in at supabase.com and create an organisation (Free plan).
2. **New project**:
   - Name: e.g. `sandy-labs`.
   - Database password: generate a strong one and keep it in a password manager. The app
     never needs it; only the CLI (`db push`) and direct database connections do.
   - Region: an EU region, e.g. **Central EU (Frankfurt)** or **West EU (Ireland)**. It
     cannot be changed later.
3. Free-plan notes: a free project is **paused after about a week without activity** (it
   can be resumed from the dashboard) and has small database and storage quotas. Check
   the current limits on Supabase's pricing page before launch.

## 2. Apply the migrations (0001 → 0015, in order)

The schema lives in `db/migrations/`:

| File | What it adds |
| --- | --- |
| `0001_foundation.sql` | Tables, row-level security, `create_workspace`, task limits |
| `0002_storage.sql` | The private `brand-files` bucket and its policies |
| `0003_launch_integration.sql` | `import_start_draft`, usage reservations, rate limits, stale tasks, contact messages |
| `0004_business_bots.sql` | Each brand's business bots and their setups (`bot_installs`, `save_bot_install`, `confirm_bot_engine`) |
| `0005_bot_documents.sql` | Files handed to a bot (`bot_documents`, `add_bot_document`; stored in `brand-files` under `<workspace>/bots/<bot>/`) |
| `0006_billing.sql` | Bot subscriptions with iyzico: the free trial, checkouts, `record_bot_subscription`, `sync_bot_subscription` (docs/billing-iyzico.md) |
| `0007_trial_reminder.sql` | The trial-ending e-mail, once per trial: `claim_trial_reminder`, `release_trial_reminder` |
| `0008_brand_bots.sql` | Four more bots (website, emails, content, creatives) and results up to 1 MB |
| `0009_call_list.sql` | The internal daily call list (place IDs only; docs/call-list.md) |
| `0010_order_bot.sql` | The order suggestion bot (beta) |
| `0011_call_team.sql` | The call team: roles, each caller's own list, handing over to closers, numbers per person |
| `0012_call_duration.sql` | Minutes talked on each answered call |
| `0013_call_board.sql` | The call team's leaderboard (`call_leaderboard`) |
| `0014_manual_access.sql` | Bots paid by hand: the manager's Customers page (`grant_bot_access`) |
| `0015_bot_notices.sql` | E-mails sent once: 80% of the month used, paid time ending in 3 days |

Never run `scripts/db/supabase-stubs.sql`, `rls-test.sql`, `launch-test.sql`, `bots-test.sql`
or `billing-test.sql` on the real
project: they are for the throwaway local test database only.

### Option A: SQL editor (simplest)

1. Dashboard → **SQL Editor** → New query.
2. Paste the whole of `0001_foundation.sql`, run it. Then `0002_storage.sql`,
   `0003_launch_integration.sql`, `0004_business_bots.sql`, `0005_bot_documents.sql` and
   `0006_billing.sql`, `0007_trial_reminder.sql`, `0008_brand_bots.sql`, in that order. Each must finish without an error before the next.
3. Run each file once only (they are not written to be re-run).

### Option B: Supabase CLI

The CLI reads migrations from `supabase/migrations/` (files named
`<version>_<name>.sql`), not from `db/migrations/`. From the repository root:

```bash
npx supabase init                      # creates supabase/ (config.toml); once
mkdir -p supabase/migrations
cp db/migrations/*.sql supabase/migrations/
npx supabase login                     # opens the browser
npx supabase link --project-ref <project-ref>   # the id in the project's URL; asks for the database password
npx supabase db push                   # applies 0001 … 0007 in order
```

`db/migrations/` stays the source of truth: when a new migration is added there, copy it
into `supabase/migrations/` before the next `db push`. Do not mix the two options on one
project (the CLI records what it applied; the SQL editor does not).

### Check

In the SQL editor:

```sql
-- Every table in public has row-level security on: expect no rows.
select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- The functions exist.
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' order by 1;
```

The second list should include `create_workspace`, `import_start_draft`,
`reserve_usage`, `settle_usage`, `release_usage`, `hit_rate_limit`, `fail_stale_tasks`.
Then open **Advisors → Security Advisor**; it should report no table without RLS.

## 3. Auth

Dashboard → **Authentication**:

1. **Sign In / Providers → Email**: enabled, **Confirm email: on**. Leave other providers
   off for now.
2. **URL Configuration**:
   - **Site URL**: the production address, e.g. `https://<your-domain>` (no trailing
     slash). While there is no domain yet, `http://localhost:3000`.
   - **Redirect URLs** (add each):
     - `http://localhost:3000/auth/callback`
     - `https://<your-domain>/auth/callback`
     - (optional, for preview deployments) the preview host's `/auth/callback`.

     The app sends people to `/auth/callback?next=…`; Supabase only follows addresses
     on this list.
3. **Emails → Templates** (recommended). The callback route (`app/auth/callback/route.ts`)
   accepts a `token_hash` + `type`, which works even when the link is opened in another
   browser or on another device (the default `code` link only works in the browser that
   signed up). Change the link in these templates:
   - **Confirm signup**:
     `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`
     (`RedirectTo` is the app's `/auth/callback?next=…`, so the visitor lands where they
     started, e.g. saving their start-flow draft.)
   - **Reset password**:
     `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`
     (the route sends them on to `/auth/update-password`).

   Keep the wording of the e-mails as you like; only the link changes. If the confirm
   link ever arrives without `?next=` (the redirect URL was not on the list), Supabase
   used the Site URL instead: add the missing redirect URL.
   - **Magic Link** (sign-in with a code, `codeSignInAction`): the e-mail must show the
     code, `{{ .Token }}` (for example "Your Sandy Labs code: {{ .Token }}"). The page asks
     for the code, not a link. Code length: **Authentication → Providers → Email → Email
     OTP length** (6 is fine; the page takes 6–10 digits). Codes reach only real inboxes
     once a custom SMTP sender is set (step 4): the built-in sender writes only to the
     Supabase organisation's own members.
4. **SMTP**: the built-in sender is for testing only (a few e-mails per hour). Before
   launch, set a custom SMTP sender under **Authentication → Emails → SMTP Settings**
   (separate decision: it needs an e-mail provider account).

### Ready e-mail templates (Turkish)

Supabase → **Authentication → Emails → Templates**. Paste each subject and body as they are
(the body field takes HTML). They need the custom SMTP sender (step 4) to reach anyone.

**Confirm signup**: subject `Sandy Labs hesabınızı doğrulayın`

```html
<p>Merhaba,</p>
<p>Sandy Labs hesabınızı açmak için aşağıdaki bağlantıya tıklayın:</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Hesabımı doğrula</a></p>
<p>Bu e-postayı siz istemediyseniz görmezden gelebilirsiniz.</p>
<p>Sandy Labs</p>
```

**Magic Link** (sign-in with a code): subject `Sandy Labs giriş kodunuz: {{ .Token }}`

```html
<p>Merhaba,</p>
<p>Sandy Labs giriş kodunuz:</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:bold">{{ .Token }}</p>
<p>Kodu giriş sayfasına yazın. Bir kez ve kısa bir süre geçerlidir.</p>
<p>Bu kodu siz istemediyseniz görmezden gelebilirsiniz; hesabınıza kimse giremez.</p>
<p>Sandy Labs</p>
```

**Reset password**: subject `Sandy Labs şifrenizi yenileyin`

```html
<p>Merhaba,</p>
<p>Yeni şifre belirlemek için aşağıdaki bağlantıya tıklayın:</p>
<p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery">Şifremi yenile</a></p>
<p>Bu isteği siz yapmadıysanız görmezden gelebilirsiniz; şifreniz değişmez.</p>
<p>Sandy Labs</p>
```

### The first manager

Sign up on the site with your own e-mail, then in **SQL Editor** (with your address):

```sql
insert into public.internal_staff (user_id, role, display_name)
select id, 'manager', 'Yönetici' from auth.users where email = lower('you@example.com')
on conflict (user_id) do update set role = 'manager', active = true;
```

## 4. Storage

Migration `0002` creates the bucket. Dashboard → **Storage**: there should be a bucket
`brand-files`, **Private** (not public), 25 MB file limit. Do not make it public: files are
read through row-level security or short-lived signed URLs.

## 5. Environment variables

Set these where the site runs: `.env.local` for development (copy `.env.example`), and the
hosting provider's environment settings for production. Names are those in `.env.example`.

| Variable | Where to find it | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Your address: `http://localhost:3000` locally, `https://<your-domain>` in production (the same as the Site URL above) | No |
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → **Data API** (Project URL, `https://<project-ref>.supabase.co`); also under the **Connect** button | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → **API Keys** → publishable key (`sb_publishable_…`) | No: public, row-level security applies |
| `SUPABASE_SECRET_KEY` | Project Settings → **API Keys** → secret key (`sb_secret_…`); create one if none is listed | **Yes**: bypasses row-level security |
| `SANDY_PENDING_ACCESS` | Optional. `preview` (default) lets a `pending` subscription use its services during launch, before billing exists (with iyzico's keys set, bot access follows the trial or the paid subscription instead); `none` limits services to `active`/`trialing` subscriptions | No |
| `SANDY_AI_PROVIDER`, `ANTHROPIC_API_KEY`, … | The AI section of `.env.example` (separate from Supabase) | API keys: yes |
| `BOT_ENGINE_URL`, `BOT_ENGINE_SECRET` | The bot engine's address and shared signing secret, once it runs (docs/business-bots-platform.md) | Secret: yes |
| `IYZICO_API_KEY`, `IYZICO_SECRET_KEY`, `IYZICO_BASE_URL`, `IYZICO_PRICING_PLANS` | Payments (docs/billing-iyzico.md); without them the trial works and "Subscribe" stays closed | Keys: yes |

If the project only shows the older `anon` / `service_role` keys, use **API Keys → create
new API keys** to get the publishable/secret pair; the app is written for those.

After changing environment variables, restart `npm run dev` (or redeploy).

### Keep the secret key secret

- Only in `.env.local` (ignored by git) and the host's encrypted environment settings.
  Never in `.env.example`, code, commits, screenshots, logs, issue trackers or chat
  messages (including with an AI assistant).
- It must never get a `NEXT_PUBLIC_` prefix: that would ship it to every browser.
- If it ever leaks: Project Settings → API Keys → delete that secret key and create a new
  one, then update the environment settings. Rotating it also resets the hashed
  rate-limit keys and contact-form IP hashes (they are keyed with it); nothing else
  depends on it.

## 6. Verify

1. Locally, the database tests (a throwaway Postgres, never the real project):
   `bash scripts/db/test-rls.sh` → "All … checks passed".
2. `npm run dev`, open `http://localhost:3000/auth/sign-up`, create an account with a real
   inbox. The confirmation e-mail's link should land on `/dashboard` signed in.
3. Go through the start flow (Build Your Brand), reach the summary, **Save to my
   account**. In the dashboard: **Table Editor** → `workspaces` (one row), `memberships`
   (you, owner), `subscriptions` (status `pending`), `brand_memory` (the profile). Press
   save again: no second workspace appears.
4. Open the workspace; upload a small file under Files; it appears in Storage under
   `brand-files/<workspace id>/`.
5. Sign up a second account in a private window: it must not see the first account's
   workspace (the address `/workspace/<id>` shows "not found").
6. Authentication → Users: both accounts are listed as confirmed.
