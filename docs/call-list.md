# The daily call list (internal)

An internal tool for the owner and their call team, not a bot for customers: every weekday,
each cold caller gets 35 wholesalers from anywhere in Türkiye that haven't been called yet,
with their current name, phone number and website, and one tap to record how each call went.
Built December 2026 at the owner's brief; the team (migration 0011) the same month.

## The team (0011)

| Role | Pages | What they do |
| --- | --- | --- |
| Manager (the owner) | List, Closer queue, Numbers, Team | Adds people on `/internal/team` by the e-mail they signed up with (they sign up on the site themselves first), sets their role and name, takes them off (their calls stay in the numbers). Sees everything. Can call from their own list too. |
| Cold caller | List, Numbers (their own) | Their own 35 new places a day (`ENGINE_CALLS_PER_DAY`), nobody else has any of them that day, plus their call-backs due today first. Outcomes: no answer, busy, call back (a date), interested → a closer with a note, no (a reason), don't call again. |
| Closer | Closer queue, Numbers (their own) | The places handed to them, meetings first by date, each with who handed it over and every call and note so far. Names and numbers are fetched only when they press the button (each place counts). Outcomes: no answer, busy, call back, meeting set (a date, then the discovery notes), customer, lost (a reason), don't call again. |

- **The leaderboard** (migration 0013, `call_leaderboard`, `components/internal/InternalShell.tsx`):
  on every call-team page the left column ranks everyone on the team by calls, most first,
  today or this week (Monday, Istanbul time), with reached, handed over (a closer: sales) and
  talk time; on phones it folds into one line ("2nd of 5 · 27 calls") that opens. Counts only:
  who called which place stays visible by role. Over each list, "Your day": their own calls,
  reached, handed over or sales, talk time and what is left on the list. Both refresh every
  minute and after each saved call.
- **Signing in**: with e-mail and password, or with a code sent by e-mail ("E-mail code",
  existing accounts only; needs the custom SMTP sender and the Magic Link template showing
  `{{ .Token }}`, docs/supabase-setup.md).
- **How long they talked** (migration 0012, `call_logs.talk_seconds`): every outcome where
  someone answered asks "How many minutes did you talk?"; the page suggests it from the time
  since "Call" was pressed (it can't see the call itself) and the caller corrects it; no answer
  and busy have none. In the numbers (talk time, per call), the history and the CSV.
- **Numbers** (`/internal/calls/summary`): for today, the last 7 and the last 30 days, each
  caller's calls, reached, talk time, talk per call, call-backs, places handed over and calls →
  interest; each closer's places received, calls, talk time, meetings, sales, lost and handed → sale. The manager also sees the
  weekly log, every place by status and the CSV.
- **A place's page** (`/internal/calls/place/<id>`): its whole history, with who did what.
- **Who sees what** (row-level security, `can_see_call_place`): the manager everything; a
  caller the places on their lists, their call-backs and the ones they handed over; a closer
  the places handed to them; anyone the places they logged a call on. `record_call` checks the
  role too (a caller can't set a meeting or touch a place once it's with a closer; a closer
  can't hand over).
- Callers and closers who sign in go straight to the call list (they have no brand); the
  manager has a link on the dashboard.
- **Google's cost with a team**: 10 callers × 35 a weekday ≈ 7,700 Place Details a month,
  well past the free 1,000 (Place Details Enterprise: 20 US dollars per 1,000 after that,
  checked December 2026). `ENGINE_CALLS_DETAILS_CAP` on the engine is the month's hard stop:
  raise it only with the owner's approval of the cost.
- **Online**: a team calls from its own phones and computers, so the site and the engine must
  be online (not on the owner's computer), each with the same `BOT_ENGINE_SECRET`.
- Engine contract rev 2: the token's `install` is the member's user id; the engine checks
  their role (`call_member_role`) and which places are theirs (`visible_call_places`).

## How it works

| When | Where | What |
| --- | --- | --- |
| Every night from 02:00 (Istanbul) | bot engine (`engine/calls` in `chanaxint/sandy-labs-engine`) | Google Places Text Search for "`<category> <province>`", every page, **place IDs only**. New IDs go into `call_leads` as `new`; known ones are left alone. A search is repeated after 30 days. |
| When a caller first opens `/internal/calls` on a weekday | engine, asked by the site | Their 35 place IDs are picked (`pick_call_day`, one picker at a time): new places only, none someone else has that day, spread over the provinces. Then Place Details for their call-backs due today and each new place, live: name, phone, website, address, open or closed. Closed places and places without a phone number are marked (`closed`, `no_phone`) and replaced by the next new ones. The answer goes to the page and nowhere else. |
| Each call | site → Supabase (`record_call`) | The outcome in `call_logs`, the place's status with it. "Meeting set" opens the discovery notes. "Don't call again" is for good: the place never appears on a list again. |
| Any time | `/internal/calls/summary` | Per week: calls, reached, meetings, customers, the five most common reasons for a "no"; every place by status; the call log as CSV. |

Categories: gıda, hırdavat, inşaat malzemesi, kırtasiye, temizlik malzemesi, ambalaj and
oto yedek parça toptancısı (`engine/calls/areas.py`), in all 81 provinces.

## Google's rules (checked against the Places API docs, December 2026)

- **Only place IDs are stored.** Names, addresses and phone numbers must not be pre-fetched,
  cached or stored ("You must not pre-fetch, cache, or store Places API content beyond the
  allowed exceptions"). No table has a column for them; the engine fetches them when the
  page is opened and keeps nothing. This is why the 08:30 job picks IDs only: fetching the
  details then would be pre-fetching. The page keeps them in memory while it is open; opening
  it again the same day asks first, because it fetches (and counts) the uncalled ones again.
- Latitude and longitude may be kept 30 days; we don't keep them at all.
- **Text Search** field mask `places.id,nextPageToken`: "Text Search Essentials (IDs Only)",
  free and unlimited. At most 20 results a page and 60 a search.
- **Place Details** field mask `id,displayName,nationalPhoneNumber,websiteUri,formattedAddress,businessStatus`:
  the phone number and website are Enterprise fields, and a request is billed at the highest
  SKU in its mask, so every call is "Place Details Enterprise": 1,000 free a month.
- **The month's cap is 950** (`places_api_usage`, `take_places_details`, row-locked): every
  call is counted before it is made; at 950 the list stops and the page says so. Google's
  month is counted in US Pacific time. 35 a weekday is about 770 a month plus the skipped
  places, so the free 1,000 is never reached.
- **Attribution**: Places data shown without a Google map carries "Google Maps" (the logo, or
  where space is short the words "Google Maps", unchanged and untranslated). The page shows
  the words under the list.
- No scraping of Google Maps; no SMS, e-mail or WhatsApp sent: the owner makes the calls.

## Access

- The tables (migration `0009_call_list.sql`) have row-level security: only users listed in
  `internal_staff` read them, and calls are written only through `record_call` (staff only).
  Anyone else gets "not found" on the pages and the API. The engine writes with the service
  role (its Supabase secret key, in the `apikey` header).
- The Google key lives only on the engine server (`ENGINE_GOOGLE_PLACES_KEY`).
- Tests: `scripts/db/calls-test.sql` (run by `bash scripts/db/test-rls.sh`), the site's
  `tests/unit/calls.spec.ts`, the engine's `tests/test_calls.py` (a fake Google, the same
  rules in memory). Preview with made-up places: `/studio/calls` (`?view=summary`).

## Setting it up (the owner's steps; paid steps only with the owner's approval)

1. **Supabase**: the project exists (`docs/supabase-setup.md`) and migration 0009 is applied.
2. **Make yourself staff** (once): sign up on the site, then in Supabase → SQL Editor run
   `insert into public.internal_staff (user_id) select id from auth.users where email = 'YOUR@EMAIL';`
3. **Google Cloud**: a project with a billing account (Google asks for one even within the
   free usage), **Places API (New)** enabled, an API key restricted to *Places API (New)*
   only (Credentials → the key → API restrictions). Optionally a budget alert.
4. **On the engine server** (`.env`): `ENGINE_GOOGLE_PLACES_KEY`, `ENGINE_SUPABASE_URL`,
   `ENGINE_SUPABASE_SECRET_KEY`; leave `ENGINE_CALLS_PROVINCES` empty for now.
5. **The trial**: one province and one category, by hand on the server:
   `docker compose exec engine python -m engine.calls scan --province Konya --category "gıda toptancısı"`
   prints the place IDs found and the Place Details used (none: the search is free). Then open
   `/internal/calls`: the list is picked and its details fetched; the page shows the month's count.
6. **All of Türkiye**, after the trial: `ENGINE_CALLS_PROVINCES=all` in `.env`, then
   `docker compose up -d`. The night search then works through the 567 searches (all within one
   night; then each again after 30 days).

## Not here

- Big cities: a search gives at most 60 places, so İstanbul's 60 wholesalers per category are
  only a start; splitting big provinces by district is the next step.
- Calling back: places answered "no answer" or "busy" are not put on a later list.
