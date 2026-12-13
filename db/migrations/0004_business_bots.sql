-- Sandy Labs: business bots in the workspace (append-only; 0001-0003 stay as they are).
-- Plan: docs/business-bots-platform.md ("How a customer gets a bot").
--
--   bot_installs         one row per workspace and bot: the customer's setup answers, the
--                        bot engine's settings made from them (lib/bots/setup/<bot>.ts
--                        toSettings), where the bot stands, and which revision of the
--                        settings the bot engine has confirmed.
--   save_bot_install     the server saves a setup (after checking the answers with the same
--                        rules as the form); every save is a new revision.
--   confirm_bot_engine   the server records what the bot engine answered for a revision
--                        (it took the settings, a test run, live, paused).
--
-- Members read their workspace's installs; nobody writes them from the browser. Both
-- functions are for the server (service_role) only and check membership themselves too.
-- lib/db/types.ts mirrors all of this: keep the two in step.

create table public.bot_installs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  bot text not null check (bot in ('assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants')),
  -- setup: answers missing · ready: set up, waiting for the bot engine · testing: the engine
  -- took the settings, a test run is on · live: working for the customer · paused.
  status text not null default 'setup' check (status in ('setup', 'ready', 'testing', 'live', 'paused')),
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 65536),
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 65536),
  lang text not null default 'en' check (lang in ('en', 'tr')),
  -- Each save adds one; the engine confirms the revision it runs on.
  revision int not null default 1 check (revision > 0),
  engine_revision int check (engine_revision is null or engine_revision > 0),
  engine_checked_at timestamptz,
  engine_note text check (engine_note is null or char_length(engine_note) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, bot)
);

create trigger bot_installs_updated_at before update on public.bot_installs
  for each row execute function public.set_updated_at();

alter table public.bot_installs enable row level security;
revoke all on public.bot_installs from anon, authenticated;
grant select on public.bot_installs to authenticated;
grant all on public.bot_installs to service_role;

create policy "bot_installs: members read" on public.bot_installs
  for select to authenticated using ((select public.is_member(workspace_id)));

-- save_bot_install -----------------------------------------------------------------------------
-- p_complete: every question the setup needs is answered (checked by the server with the
-- form's own rules, lib/bots/setup/server.ts). An incomplete save keeps or makes the bot
-- 'setup'; a complete one makes a 'setup' bot 'ready'. A bot the engine already runs
-- (testing, live, paused) keeps its status: the new revision waits for the engine to
-- confirm it, and an incomplete save is refused for it.

create or replace function public.save_bot_install(
  p_user uuid,
  p_workspace uuid,
  p_bot text,
  p_answers jsonb,
  p_settings jsonb,
  p_complete boolean,
  p_lang text
) returns public.bot_installs
language plpgsql security definer set search_path = '' as $$
declare
  current public.bot_installs;
  saved public.bot_installs;
begin
  if p_user is null or not exists (
    select 1 from public.memberships m where m.workspace_id = p_workspace and m.user_id = p_user
  ) then
    raise exception 'bots: not a member' using errcode = '42501';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or p_settings is null or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'bots: invalid answers' using errcode = '22023';
  end if;
  if coalesce(p_lang, '') not in ('en', 'tr') then
    raise exception 'bots: invalid lang' using errcode = '22023';
  end if;

  select * into current from public.bot_installs
    where workspace_id = p_workspace and bot = p_bot
    for update;

  if not found then
    insert into public.bot_installs (workspace_id, bot, status, answers, settings, lang, created_by, updated_by)
    values (p_workspace, p_bot, case when p_complete then 'ready' else 'setup' end, p_answers, p_settings, p_lang, p_user, p_user)
    returning * into saved;
    return saved;
  end if;

  if current.status in ('testing', 'live', 'paused') and not p_complete then
    raise exception 'bots: incomplete' using errcode = '22023';
  end if;

  update public.bot_installs set
    answers = p_answers,
    settings = p_settings,
    lang = p_lang,
    status = case
      when current.status in ('testing', 'live', 'paused') then current.status
      when p_complete then 'ready'
      else 'setup'
    end,
    revision = current.revision + 1,
    updated_by = p_user
  where id = current.id
  returning * into saved;
  return saved;
end;
$$;

-- confirm_bot_engine ---------------------------------------------------------------------------
-- What the bot engine said about one revision. A stale answer (an older revision than the
-- one saved since) changes nothing and returns false. Only the engine's answer can make a
-- bot testing, live or paused; 'setup' and 'ready' are the customer's side.

create or replace function public.confirm_bot_engine(
  p_install uuid,
  p_revision int,
  p_status text,
  p_note text default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  current public.bot_installs;
begin
  if p_status not in ('testing', 'live', 'paused') then
    raise exception 'bots: invalid engine status' using errcode = '22023';
  end if;
  select * into current from public.bot_installs where id = p_install for update;
  if not found then
    raise exception 'bots: no such install' using errcode = 'P0002';
  end if;
  if p_revision <> current.revision then
    return false;
  end if;
  if current.status = 'setup' then
    raise exception 'bots: setup not finished' using errcode = '22023';
  end if;
  update public.bot_installs set
    status = p_status,
    engine_revision = p_revision,
    engine_checked_at = now(),
    engine_note = left(p_note, 500)
  where id = p_install;
  return true;
end;
$$;

revoke execute on function public.save_bot_install(uuid, uuid, text, jsonb, jsonb, boolean, text) from public, anon, authenticated;
revoke execute on function public.confirm_bot_engine(uuid, int, text, text) from public, anon, authenticated;
grant execute on function public.save_bot_install(uuid, uuid, text, jsonb, jsonb, boolean, text) to service_role;
grant execute on function public.confirm_bot_engine(uuid, int, text, text) to service_role;
