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
