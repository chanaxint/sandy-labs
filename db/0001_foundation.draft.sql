-- Sandy Labs: first database schema (DRAFT, not applied anywhere).
-- Written for Postgres on Supabase (auth.users, auth.uid(), pgvector); review before use.
-- One workspace = one brand. Every brand-owned row carries workspace_id and is visible
-- only to that workspace's members (row-level security).

create extension if not exists vector;

-- People ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  locale text not null default 'en' check (locale in ('en', 'tr')),
  created_at timestamptz not null default now()
);

-- Brand workspaces -----------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  brand_name text,                       -- null while "I need a name"
  needs_name boolean not null default false,
  sector text,
  created_at timestamptz not null default now()
);

create table public.memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create or replace function public.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships m where m.workspace_id = ws and m.user_id = auth.uid());
$$;

-- What the customer chose in the start flow (lib/site/start.ts StartDraft, v1) ------
create table public.onboarding_submissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  draft_version int not null,
  choice_kind text check (choice_kind in ('bundle', 'single')),
  choice_id text,                        -- PlanId or ServiceId (lib/ecosystem/plans.ts)
  site_type text,
  design_style text,
  brief text,
  raw jsonb not null,                    -- the draft as sent, for later re-reading
  created_at timestamptz not null default now()
);

-- Subscriptions (no billing provider yet: status stays 'pending' until one exists) --
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  plan_id text not null,                 -- 'launch' | 'growth' | 'agency' | a ServiceId
  status text not null default 'pending' check (status in ('pending', 'trialing', 'active', 'past_due', 'canceled')),
  provider text,                         -- e.g. 'iyzico' | 'stripe' once chosen
  provider_ref text,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- Brand memory: what every agent reads and writes back -----------------------------
create table public.brand_memory (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null check (kind in ('profile', 'strategy', 'voice', 'audience', 'decision', 'asset', 'note')),
  title text not null,
  body text not null,
  source text not null default 'customer' check (source in ('customer', 'agent', 'team')),
  approved_by uuid references auth.users (id),
  approved_at timestamptz,
  embedding vector(1024),                -- dimension depends on the embedding model chosen
  created_at timestamptz not null default now(),
  superseded_by uuid references public.brand_memory (id)
);
create index brand_memory_ws on public.brand_memory (workspace_id, kind);

-- Files (stored in object storage; this is the index) ------------------------------
create table public.brand_files (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  storage_path text not null,
  mime_type text,
  bytes bigint,
  label text,
  created_at timestamptz not null default now()
);

-- Agent work: a task, its steps (one per specialist), approvals, deliverables --------
create table public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  service_id text not null check (service_id in ('presence', 'sites', 'reach', 'flow', 'assistant')),
  goal text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'awaiting_approval', 'done', 'failed', 'canceled')),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agent_steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.agent_tasks (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent text not null,                   -- 'coordinator' | 'presence' | 'sites' | 'reach' | 'flow'
  status text not null default 'queued',
  input jsonb,
  output jsonb,
  needs_approval boolean not null default false,
  approved_by uuid references auth.users (id),
  approved_at timestamptz,
  usage jsonb,                           -- model, tokens, cost estimate
  created_at timestamptz not null default now()
);

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid references public.agent_tasks (id) on delete set null,
  kind text not null,                    -- 'name_ideas' | 'logo' | 'identity' | 'site' | 'post' | 'ad' | 'report' ...
  title text not null,
  content jsonb,
  file_id uuid references public.brand_files (id),
  status text not null default 'draft' check (status in ('draft', 'approved', 'published', 'archived')),
  created_at timestamptz not null default now()
);

-- Row-level security: members only ---------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.memberships enable row level security;
alter table public.onboarding_submissions enable row level security;
alter table public.subscriptions enable row level security;
alter table public.brand_memory enable row level security;
alter table public.brand_files enable row level security;
alter table public.agent_tasks enable row level security;
alter table public.agent_steps enable row level security;
alter table public.deliverables enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "member reads workspace" on public.workspaces for select using (public.is_member(id));
create policy "member sees memberships" on public.memberships for select using (public.is_member(workspace_id));
create policy "members" on public.onboarding_submissions for all using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
create policy "members read subscriptions" on public.subscriptions for select using (public.is_member(workspace_id));
create policy "members" on public.brand_memory for all using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
create policy "members" on public.brand_files for all using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
create policy "members read tasks" on public.agent_tasks for select using (public.is_member(workspace_id));
create policy "members create tasks" on public.agent_tasks for insert with check (public.is_member(workspace_id));
create policy "members read steps" on public.agent_steps for select using (public.is_member(workspace_id));
create policy "members" on public.deliverables for select using (public.is_member(workspace_id));
-- Writes to subscriptions, agent_steps and agent status come only from the server
-- (service role: billing webhooks, the job runner), never from the browser.
-- Workspace creation goes through a server action that also inserts the owner membership.
