# The daily call list (internal)

An internal tool for the owner, not a bot for customers: every weekday morning, 35
wholesalers from anywhere in Türkiye that haven't been called yet, with their current name,
phone number and website, and one tap to record how each call went. Built December 2026 at
the owner's brief.

## How it works

| When | Where | What |
| --- | --- | --- |
| Every night from 02:00 (Istanbul) | bot engine (`engine/calls` in `chanaxint/sandy-labs-engine`) | Google Places Text Search for "`<category> <province>`", every page, **place IDs only**. New IDs go into `call_leads` as `new`; known ones are left alone. A search is repeated after 30 days. |
| Weekdays from 08:30 | engine | The day's 35 place IDs are picked (`pick_call_day`): new places only, spread over the provinces. |
| When the owner opens `/internal/calls` | engine, asked by the site | Place Details for each place, live: name, phone, website, address, open or closed. Closed places and places without a phone number are marked (`closed`, `no_phone`) and replaced by the next new ones. The answer goes to the page and nowhere else. |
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
