# Sandy Labs: SaaS foundation (day 2 onwards)

How the subscription platform grows out of the current site with as little rework as
possible. Nothing here is built yet; each external service needs the owner's approval
(accounts, keys, any cost) before it is set up.

## What already exists and carries over

| Today (frontend only) | Becomes |
| --- | --- |
| `lib/ecosystem/services.ts`: the four services | Seed data for the `services` table; the pages keep reading the config until the DB is the source |
| `lib/ecosystem/plans.ts`: bundles (prices `null`) | The plan catalogue; prices and billing IDs filled in when billing exists |
| The start flow (`CreateFlow.tsx`, `lib/site/start.ts`), draft saved in `localStorage` (`sandy-start-draft`, versioned) | The onboarding of a new account: the saved draft is posted once the visitor signs up, becoming the brand's first workspace and memory |
| `lib/site/nav.ts` `plannedRoutes` (`/account`, `/workspace`, `/dashboard`) | The authenticated app |
| `proxy.ts` (Studio lock) | Also protects the app routes (session check) |

## Shape of the platform

```
Account (person) ──< Membership >── Workspace (one brand)
                                      ├─ Subscription (plan or single services, status)
                                      ├─ Brand memory: profile, strategy, voice, decisions, files
                                      ├─ Deliverables: name ideas, logos, site, posts, ads, reports
                                      └─ Agent runs: tasks, steps, approvals, outputs
```

- **Workspace = one brand.** Everything is scoped by `workspace_id` (row-level security).
- **Brand memory** is structured first (profile, strategy, voice rules, decisions with
  dates and who approved them) plus files; a vector index over documents and past
  deliverables lets agents recall context. Agents read from it and write back what was
  decided, so the next task starts from it.
- **Coordinated agents:** one coordinator plans a task into steps for specialist agents
  (Presence, Sites, Reach, Flow); every step that changes the brand waits for the
  customer's approval. Runs are long, so they go through a job queue, not a page request.
- **Subscriptions** gate which specialists a workspace can use (`plans.ts` `services`).

## Services to decide on (owner's approval needed)

| Need | Options (pick one) | Notes |
| --- | --- | --- |
| Hosting | Vercel | Fits Next.js; the film's media is large (see README): consider a CDN or object storage for `public/media` |
| Database + auth + files | Supabase (Postgres, Auth, Storage, pgvector) **or** Neon + Auth.js/Clerk + S3/R2 | Supabase gives the most in one service for a fast start |
| AI models | Claude API (Anthropic) | Per-token cost; set a budget and limits per workspace |
| Background jobs | Inngest **or** Trigger.dev | Agent runs, retries, approvals |
| Payments | iyzico (Turkey) and/or Stripe | Subscriptions in TRY need a Turkish provider; decide currency and prices first |
| Email | Resend **or** Postmark | Sign-in links, notifications |
| Analytics / errors | Plausible or Vercel Analytics; Sentry | Privacy-friendly; consent banner if cookies are used |

## Recommendation for the 72-hour launch (pending the owner's approval)

- **Chosen by the owner (December 2026): the domain and DNS on Cloudflare, the site and the
  bot engine on one Hetzner server** (Docker: `Dockerfile` here, standalone output with
  `SANDY_STANDALONE=1`; compose, Caddy for HTTPS, the nightly sweep by cron: the engine repo's
  `server/` and `KURULUM-SUNUCU.md`). Stage 1 is the showcase (no Supabase: accounts stay out
  of sight), stage 2 the full system. The journey film's video stays out of the image
  (`.dockerignore`); it is off the page. `vercel.json` stays for a later move.
- **App hosting considered first: Vercel (Pro for commercial use).** Next.js 16 runs as built, including
  `proxy.ts` (the Studio lock). Cloudflare (Workers + OpenNext) was weighed and set aside
  for now: static asset files are capped at 25 MiB (the film's parts are 42–45 MB), the
  adapter does not recognise Next 16 `proxy.ts` yet (Node middleware), and Cloudflare
  itself now points new apps to another framework (vinext). Revisit after launch.
- **Film media: Cloudflare R2** (zero egress; ~0.5 GB costs cents a month) on a custom
  media domain, so the ~465 MB journey does not eat the host's bandwidth. Needs: a media
  base URL in `lib/journey/config.ts`, CORS for range requests, and that origin added to
  `media-src`/`connect-src` in the CSP (`next.config.ts`). Until then Vercel serves it.
- **Database, auth, files: Supabase Pro, EU region.** Postgres with row-level security,
  email/OAuth sign-in, storage and pgvector in one service; the Free plan pauses after a
  week of inactivity, so not for production. Schema draft: `db/migrations/0001_foundation.sql (+ 0002_storage.sql; isolation tests: bash scripts/db/test-rls.sh)`.
- **AI: Claude API.** The central Sandy assistant on the Messages API with tools
  (streaming, prompt caching of the brand memory); longer specialist work (name + logo
  brief, site draft) as background jobs, either our own job runner or Managed Agents
  (beta; bills session runtime on top of tokens). Per-workspace budgets from day one.
- **Payments: later**, once prices exist (iyzico for TRY subscriptions; Stripe optional).

## Day-2 order (MVP)

1. Approve the services above; create the projects; keys go to the hosting provider's
   environment settings (never into the repo).
2. Auth (email link) + `workspaces`, `memberships`, `brand_profiles` tables with RLS.
3. Post the saved start-flow draft on sign-up → first workspace + brand profile.
4. `/workspace` dashboard (read-only first): brand profile, chosen plan, deliverables list.
5. First real agent flow end to end (e.g. brand name + logo brief under SandyPresence),
   with approval steps, behind the job queue.
6. Billing once prices are set; subscription status gates the agents.

## Rules that stay

- No fake backend or fake AI output: a feature shows as working only when it works.
- The journey, its media and the design identity are untouched by the app work.
- Secrets live only in the hosting environment; the repo stays free of keys.
