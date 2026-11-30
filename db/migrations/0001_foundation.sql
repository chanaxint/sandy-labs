-- Sandy Labs: foundation schema (Supabase Postgres 15+).
--
-- One workspace = one brand. Every brand-owned row carries workspace_id and row-level
-- security limits it to that workspace's members. The app's view of these tables is
-- lib/db/types.ts: keep the two in step (names, columns, nullability, check values).
--
-- Who writes what:
--   browser (role authenticated, under RLS): its own profile; brand memory as the
--     customer; files; onboarding answers; tasks; its own chat messages.
--   server (role service_role, bypasses RLS): workspaces outside create_workspace,
--     memberships, subscriptions, agent steps, deliverables, usage, limits, agent memory.
--   anon: nothing.
--
-- Cross-row references inside a workspace use composite foreign keys
-- (task_id, workspace_id) so a row can never point at another workspace's task, file
-- or memory entry, whoever writes it.

create extension if not exists vector with schema extensions;
-- On a plain Postgres without the `extensions` schema, run the stub first
-- (scripts/db/supabase-stubs.sql creates it).

-- Helpers ---------------------------------------------------------------------------

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- People ----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 120),
  locale text not null default 'en' check (locale in ('en', 'tr')),
  created_at timestamptz not null default now()
);

-- A profile row for every new auth user (Supabase Auth inserts into auth.users).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  name text := nullif(left(btrim(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name', '')), 120), '');
  loc text := case when meta ->> 'locale' in ('en', 'tr') then meta ->> 'locale' else 'en' end;
begin
  insert into public.profiles (id, display_name, locale)
  values (new.id, name, loc)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Brand workspaces ------------------------------------------------------------------

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  brand_name text check (char_length(btrim(brand_name)) between 1 and 120),  -- null while "I need a name"
  needs_name boolean not null default false,
  sector text check (char_length(sector) <= 120),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint workspaces_named check (needs_name or brand_name is not null)
);
create index workspaces_created_by on public.workspaces (created_by);

create table public.memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index memberships_user on public.memberships (user_id);

-- Security definer so policies can call it without recursing into memberships' own RLS.
create or replace function public.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;

-- Spending and pacing limits per workspace (free-tier defaults; the server raises them
-- with the subscription). The job runner enforces the monthly ones from usage_events;
-- the task limits are enforced on insert below.
create table public.workspace_limits (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  monthly_token_limit integer not null default 200000 check (monthly_token_limit >= 0),
  monthly_cost_limit_usd numeric(10, 2) not null default 5 check (monthly_cost_limit_usd >= 0),
  daily_task_limit integer not null default 20 check (daily_task_limit >= 0),
  max_open_tasks integer not null default 5 check (max_open_tasks >= 0),
  updated_at timestamptz not null default now()
);

create trigger workspace_limits_updated_at
  before update on public.workspace_limits
  for each row execute function public.set_updated_at();

-- Every workspace gets its default limits, however it is created.
create or replace function public.add_default_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.workspace_limits (workspace_id) values (new.id)
  on conflict (workspace_id) do nothing;
  return new;
end;
$$;

create trigger workspaces_default_limits
  after insert on public.workspaces
  for each row execute function public.add_default_limits();

-- The browser's only way to create a workspace: the caller becomes its owner, and the
-- workspace, membership and default limits are written in one transaction.
create or replace function public.create_workspace(p_brand_name text, p_needs_name boolean, p_sector text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  ws uuid;
  owned int;
begin
  if uid is null then
    raise exception 'create_workspace: not signed in' using errcode = '42501';
  end if;

  -- Keep one account from creating workspaces without end.
  select count(*) into owned from public.workspaces w where w.created_by = uid;
  if owned >= 20 then
    raise exception 'create_workspace: workspace limit reached' using errcode = '54000';
  end if;

  insert into public.workspaces (brand_name, needs_name, sector, created_by)
  values (
    nullif(btrim(p_brand_name), ''),
    coalesce(p_needs_name, false),
    nullif(btrim(p_sector), ''),
    uid
  )
  returning id into ws;

  insert into public.memberships (workspace_id, user_id, role) values (ws, uid, 'owner');
  -- workspace_limits: added by the workspaces_default_limits trigger above.

  return ws;
end;
$$;

-- What the customer chose in the start flow (lib/site/start.ts StartDraft) -------------

create table public.onboarding_submissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  draft_version integer not null check (draft_version > 0),
  choice_kind text check (choice_kind in ('bundle', 'single', 'custom')),
  choice_id text check (char_length(choice_id) <= 64),   -- PlanId or ServiceId (lib/ecosystem/plans.ts)
  site_type text check (char_length(site_type) <= 64),
  design_style text check (char_length(design_style) <= 64),
  brief text check (char_length(brief) <= 20000),
  raw jsonb not null check (pg_column_size(raw) <= 65536),  -- the draft as sent
  created_at timestamptz not null default now()
);
create index onboarding_submissions_ws on public.onboarding_submissions (workspace_id, created_at);

-- Subscriptions (no billing provider yet: status stays 'pending' until one exists) -----

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  plan_id text not null check (plan_id in ('launch', 'growth', 'agency', 'presence', 'sites', 'reach', 'flow', 'custom')),
  services text[] not null default '{}'
    check (services <@ array['presence', 'sites', 'reach', 'flow']::text[] and array_position(services, null) is null),
  status text not null default 'pending' check (status in ('pending', 'trialing', 'active', 'past_due', 'canceled')),
  provider text,                          -- e.g. 'iyzico' | 'stripe' once chosen
  provider_ref text,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);
create index subscriptions_ws on public.subscriptions (workspace_id, created_at);

-- Brand memory: what every agent reads and writes back ---------------------------------

create table public.brand_memory (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null check (kind in ('profile', 'strategy', 'voice', 'audience', 'decision', 'asset', 'note')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) <= 20000),
  source text not null default 'customer' check (source in ('customer', 'agent', 'team')),
  created_by uuid references auth.users (id) on delete set null,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  superseded_by uuid,
  embedding extensions.vector(1024),      -- not used by the app yet; dimension follows the embedding model
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (superseded_by, workspace_id)
    references public.brand_memory (id, workspace_id) on delete set null (superseded_by),
  check (superseded_by is null or superseded_by <> id)
);
create index brand_memory_ws on public.brand_memory (workspace_id, created_at);
create index brand_memory_ws_kind on public.brand_memory (workspace_id, kind);

-- From the browser, an approval is always the signed-in member's own, stamped now.
create or replace function public.guard_memory_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if new.approved_by is distinct from old.approved_by then
    if new.approved_by is not null and new.approved_by <> (select auth.uid()) then
      raise exception 'brand_memory: approve as yourself' using errcode = '42501';
    end if;
    new.approved_at := case when new.approved_by is null then null else now() end;
  else
    new.approved_at := old.approved_at;
  end if;
  return new;
end;
$$;

create trigger brand_memory_guard_approval
  before update on public.brand_memory
  for each row execute function public.guard_memory_approval();

-- Files (in the private "brand-files" bucket under <workspace_id>/; this is the index) --

create table public.brand_files (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  storage_path text not null unique
    check (char_length(storage_path) <= 1024 and position('..' in storage_path) = 0),
  mime_type text check (char_length(mime_type) <= 255),
  bytes bigint check (bytes >= 0),
  label text check (char_length(label) <= 200),
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  constraint brand_files_in_workspace check (split_part(storage_path, '/', 1) = workspace_id::text)
);
create index brand_files_ws on public.brand_files (workspace_id, created_at);

-- Agent work: a task, its steps (one per specialist), approvals, deliverables ----------

create table public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  service_id text not null check (service_id in ('presence', 'sites', 'reach', 'flow')),
  goal text not null check (char_length(goal) between 1 and 4000),
  status text not null default 'queued' check (status in ('queued', 'running', 'awaiting_approval', 'done', 'failed', 'canceled')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create index agent_tasks_ws on public.agent_tasks (workspace_id, created_at);
create index agent_tasks_ws_open on public.agent_tasks (workspace_id)
  where status in ('queued', 'running', 'awaiting_approval');

create trigger agent_tasks_updated_at
  before update on public.agent_tasks
  for each row execute function public.set_updated_at();

-- Pacing: daily_task_limit and max_open_tasks from workspace_limits, for every writer.
create or replace function public.enforce_task_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  lim public.workspace_limits;
  today int;
  open_now int;
begin
  -- Lock the limits row so concurrent inserts for one workspace queue up here.
  select * into lim from public.workspace_limits l where l.workspace_id = new.workspace_id for update;
  if not found then
    return new;
  end if;

  select count(*) into today from public.agent_tasks t
  where t.workspace_id = new.workspace_id and t.created_at >= date_trunc('day', now());
  if today >= lim.daily_task_limit then
    raise exception 'daily task limit reached' using errcode = '54000';
  end if;

  select count(*) into open_now from public.agent_tasks t
  where t.workspace_id = new.workspace_id and t.status in ('queued', 'running', 'awaiting_approval');
  if open_now >= lim.max_open_tasks then
    raise exception 'too many open tasks' using errcode = '54000';
  end if;

  return new;
end;
$$;

create trigger agent_tasks_limits
  before insert on public.agent_tasks
  for each row execute function public.enforce_task_limits();

create table public.agent_steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent text not null check (agent in ('coordinator', 'presence', 'sites', 'reach', 'flow')),
  status text not null default 'queued'
    check (status in ('queued', 'running', 'awaiting_approval', 'approved', 'rejected', 'done', 'failed')),
  input jsonb,
  output jsonb,
  needs_approval boolean not null default false,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (task_id, workspace_id) references public.agent_tasks (id, workspace_id) on delete cascade
);
create index agent_steps_ws on public.agent_steps (workspace_id, created_at);
create index agent_steps_task on public.agent_steps (task_id, created_at);

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid,
  kind text not null,                     -- 'name_ideas' | 'logo' | 'identity' | 'site' | 'post' | 'ad' | 'report' ...
  title text not null,
  content jsonb,
  file_id uuid,
  status text not null default 'draft' check (status in ('draft', 'approved', 'published', 'archived')),
  created_at timestamptz not null default now(),
  foreign key (task_id, workspace_id) references public.agent_tasks (id, workspace_id) on delete set null (task_id),
  foreign key (file_id, workspace_id) references public.brand_files (id, workspace_id) on delete set null (file_id)
);
create index deliverables_ws on public.deliverables (workspace_id, created_at);
create index deliverables_task on public.deliverables (task_id);
create index deliverables_file on public.deliverables (file_id);

-- The central assistant's conversation per workspace -------------------------------------

create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 20000),
  task_id uuid,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (task_id, workspace_id) references public.agent_tasks (id, workspace_id) on delete set null (task_id)
);
create index assistant_messages_ws on public.assistant_messages (workspace_id, created_at);
create index assistant_messages_task on public.assistant_messages (task_id);

-- Model usage, one row per call (written by the server) ----------------------------------

create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id uuid,
  step_id uuid,
  provider text not null,
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cost_usd numeric(12, 6) not null default 0 check (cost_usd >= 0),
  created_at timestamptz not null default now(),
  foreign key (task_id, workspace_id) references public.agent_tasks (id, workspace_id) on delete set null (task_id),
  foreign key (step_id, workspace_id) references public.agent_steps (id, workspace_id) on delete set null (step_id)
);
create index usage_events_ws on public.usage_events (workspace_id, created_at);
create index usage_events_task on public.usage_events (task_id);
create index usage_events_step on public.usage_events (step_id);

-- Privileges -------------------------------------------------------------------------------
-- Supabase grants everything in `public` to anon and authenticated by default; start from
-- nothing and grant back only what the policies below are written for.

revoke all on
  public.profiles, public.workspaces, public.memberships, public.workspace_limits,
  public.onboarding_submissions, public.subscriptions, public.brand_memory, public.brand_files,
  public.agent_tasks, public.agent_steps, public.deliverables, public.assistant_messages,
  public.usage_events
from public, anon, authenticated;

grant all on
  public.profiles, public.workspaces, public.memberships, public.workspace_limits,
  public.onboarding_submissions, public.subscriptions, public.brand_memory, public.brand_files,
  public.agent_tasks, public.agent_steps, public.deliverables, public.assistant_messages,
  public.usage_events
to service_role;

-- Read access (rows still filtered by RLS).
grant select on
  public.profiles, public.workspaces, public.memberships, public.workspace_limits,
  public.onboarding_submissions, public.subscriptions, public.brand_memory, public.brand_files,
  public.agent_tasks, public.agent_steps, public.deliverables, public.assistant_messages,
  public.usage_events
to authenticated;

-- Browser writes, column by column: anything not listed takes its default (or stays).
grant insert (id, display_name, locale) on public.profiles to authenticated;
grant update (display_name, locale) on public.profiles to authenticated;

grant insert (workspace_id, draft_version, choice_kind, choice_id, site_type, design_style, brief, raw)
  on public.onboarding_submissions to authenticated;

grant insert (workspace_id, kind, title, body, source, created_by, superseded_by)
  on public.brand_memory to authenticated;
grant update (kind, title, body, approved_by, approved_at, superseded_by)
  on public.brand_memory to authenticated;

grant insert (workspace_id, storage_path, mime_type, bytes, label, uploaded_by)
  on public.brand_files to authenticated;
grant delete on public.brand_files to authenticated;

grant insert (workspace_id, service_id, goal, created_by) on public.agent_tasks to authenticated;

grant insert (workspace_id, role, content, task_id, created_by)
  on public.assistant_messages to authenticated;

-- Functions: Postgres lets PUBLIC execute new functions; take that back.
revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.create_workspace(text, boolean, text) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.add_default_limits() from public, anon, authenticated;
revoke execute on function public.enforce_task_limits() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.guard_memory_approval() from public, anon, authenticated;
grant execute on function public.is_member(uuid) to authenticated, service_role;
grant execute on function public.create_workspace(text, boolean, text) to authenticated, service_role;

-- Row-level security ------------------------------------------------------------------------
-- service_role bypasses RLS. Every policy below is for `authenticated` only, so anon has
-- neither privileges nor policies.

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.memberships enable row level security;
alter table public.workspace_limits enable row level security;
alter table public.onboarding_submissions enable row level security;
alter table public.subscriptions enable row level security;
alter table public.brand_memory enable row level security;
alter table public.brand_files enable row level security;
alter table public.agent_tasks enable row level security;
alter table public.agent_steps enable row level security;
alter table public.deliverables enable row level security;
alter table public.assistant_messages enable row level security;
alter table public.usage_events enable row level security;

-- profiles: own row only.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Read-only for members (writes come from create_workspace or the server).
create policy "workspaces: members read" on public.workspaces
  for select to authenticated using (public.is_member(id));
create policy "memberships: members read" on public.memberships
  for select to authenticated using (public.is_member(workspace_id));
create policy "workspace_limits: members read" on public.workspace_limits
  for select to authenticated using (public.is_member(workspace_id));
create policy "subscriptions: members read" on public.subscriptions
  for select to authenticated using (public.is_member(workspace_id));
create policy "agent_steps: members read" on public.agent_steps
  for select to authenticated using (public.is_member(workspace_id));
create policy "deliverables: members read" on public.deliverables
  for select to authenticated using (public.is_member(workspace_id));
create policy "usage_events: members read" on public.usage_events
  for select to authenticated using (public.is_member(workspace_id));

-- onboarding_submissions: members read and add.
create policy "onboarding_submissions: members read" on public.onboarding_submissions
  for select to authenticated using (public.is_member(workspace_id));
create policy "onboarding_submissions: members insert" on public.onboarding_submissions
  for insert to authenticated with check (public.is_member(workspace_id));

-- brand_memory: members read; the customer adds and edits as themself. Agent and team
-- entries are written by the server.
create policy "brand_memory: members read" on public.brand_memory
  for select to authenticated using (public.is_member(workspace_id));
create policy "brand_memory: members insert as customer" on public.brand_memory
  for insert to authenticated with check (
    public.is_member(workspace_id)
    and source = 'customer'
    and created_by = (select auth.uid())
    and approved_by is null
  );
create policy "brand_memory: members update" on public.brand_memory
  for update to authenticated
  using (public.is_member(workspace_id))
  with check (public.is_member(workspace_id));  -- approvals: brand_memory_guard_approval

-- brand_files: members read, add (as themself, under the workspace's folder) and remove.
create policy "brand_files: members read" on public.brand_files
  for select to authenticated using (public.is_member(workspace_id));
create policy "brand_files: members insert" on public.brand_files
  for insert to authenticated with check (
    public.is_member(workspace_id) and uploaded_by = (select auth.uid())
  );
create policy "brand_files: members delete" on public.brand_files
  for delete to authenticated using (public.is_member(workspace_id));

-- agent_tasks: members read and ask for work; status is the job runner's.
create policy "agent_tasks: members read" on public.agent_tasks
  for select to authenticated using (public.is_member(workspace_id));
create policy "agent_tasks: members insert" on public.agent_tasks
  for insert to authenticated with check (
    public.is_member(workspace_id)
    and created_by = (select auth.uid())
    and status = 'queued'
  );

-- assistant_messages: members read; they write only their own 'user' messages.
create policy "assistant_messages: members read" on public.assistant_messages
  for select to authenticated using (public.is_member(workspace_id));
create policy "assistant_messages: members insert own" on public.assistant_messages
  for insert to authenticated with check (
    public.is_member(workspace_id)
    and role = 'user'
    and created_by = (select auth.uid())
  );
