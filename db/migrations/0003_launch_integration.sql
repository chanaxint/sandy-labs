-- Sandy Labs: launch integration (append-only; 0001 and 0002 stay as they are).
--
--   import_start_draft   the start flow's draft becomes a workspace in ONE transaction,
--                        idempotent per user + key; services derived here, never trusted.
--   usage_reservations   reserve_usage / settle_usage / release_usage: spend is reserved
--                        under a lock on the workspace's limits row before a model call.
--   rate_limit_hits      hit_rate_limit: atomic fixed-window counters (keys arrive hashed).
--   fail_stale_tasks     running tasks that stopped moving are marked failed.
--   contact_messages     the contact form's messages (server writes; nobody reads them
--                        from the browser).
--
-- Every new table has RLS on and no browser privileges. The new functions are
-- security definer with an empty search_path; only import_start_draft is for the
-- browser (authenticated), the rest are for the server (service_role) only.
-- lib/db/types.ts mirrors all of this: keep the two in step.

-- Onboarding: who sent a submission, and the key that makes a repeat a no-op -----------------

alter table public.onboarding_submissions
  add column submitted_by uuid references auth.users (id) on delete set null,
  add column idempotency_key text check (char_length(idempotency_key) between 8 and 128);

-- Same user + same key = the same submission (and so the same workspace).
create unique index onboarding_submissions_idempotency
  on public.onboarding_submissions (submitted_by, idempotency_key)
  where submitted_by is not null and idempotency_key is not null;

-- The browser keeps its old insert grant (columns listed in 0001); these two columns are
-- written by import_start_draft only.

-- import_start_draft ----------------------------------------------------------------------------
-- The payload is the start flow's draft (lib/site/start.ts StartDraft, v1) plus `lang`:
--   { v: 1, savedAt, brand: { name, needsName }, sector, sectorOther,
--     choice: null | { kind: 'bundle'|'single'|'custom', id?, services? },
--     site, style, brief, finished?, lang: 'en'|'tr' }
-- Invalid input raises sqlstate 22023 ('import: invalid <field>').

create or replace function public.import_start_draft(p_payload jsonb, p_idempotency_key text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  existing uuid;
  ws uuid;
  brand jsonb;
  choice jsonb;
  v_name text;
  v_needs_name boolean;
  v_sector text;
  v_sector_other text;
  v_sector_label text;
  v_kind text;
  v_choice_id text;
  v_plan text;
  v_services text[];
  v_site text;
  v_style text;
  v_brief text;
  v_lang text;
  v_with_site boolean;
  v_profile text;
  all_services constant text[] := array['presence', 'sites', 'reach', 'flow'];
begin
  if uid is null then
    raise exception 'import_start_draft: not signed in' using errcode = '42501';
  end if;

  -- Shape and sizes ------------------------------------------------------------------------
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 128 then
    raise exception 'import: invalid idempotency key' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text) > 32768 then
    raise exception 'import: invalid payload' using errcode = '22023';
  end if;
  if p_payload -> 'v' is distinct from '1'::jsonb then
    raise exception 'import: invalid version' using errcode = '22023';
  end if;

  brand := p_payload -> 'brand';
  if jsonb_typeof(brand) is distinct from 'object'
     or jsonb_typeof(brand -> 'name') is distinct from 'string'
     or jsonb_typeof(brand -> 'needsName') is distinct from 'boolean' then
    raise exception 'import: invalid brand' using errcode = '22023';
  end if;
  v_name := btrim(brand ->> 'name');
  if char_length(v_name) > 120 then
    raise exception 'import: invalid brand' using errcode = '22023';
  end if;
  v_needs_name := (brand ->> 'needsName')::boolean or v_name = '';
  if v_needs_name then
    v_name := null;
  end if;

  if p_payload ? 'sector' and jsonb_typeof(p_payload -> 'sector') not in ('string', 'null') then
    raise exception 'import: invalid sector' using errcode = '22023';
  end if;
  v_sector := nullif(p_payload ->> 'sector', '');
  if v_sector is not null and v_sector not in ('fashion', 'beauty', 'health', 'food', 'ecommerce', 'real-estate', 'tech', 'other') then
    raise exception 'import: invalid sector' using errcode = '22023';
  end if;
  if p_payload ? 'sectorOther' and jsonb_typeof(p_payload -> 'sectorOther') <> 'string' then
    raise exception 'import: invalid sectorOther' using errcode = '22023';
  end if;
  v_sector_other := nullif(btrim(coalesce(p_payload ->> 'sectorOther', '')), '');
  if char_length(v_sector_other) > 120 then
    raise exception 'import: invalid sectorOther' using errcode = '22023';
  end if;

  -- The choice: services come from this fixed mapping (lib/ecosystem/plans.ts), never from
  -- the payload, except a custom set, which is checked against the four services.
  choice := p_payload -> 'choice';
  if choice is null or jsonb_typeof(choice) = 'null' then
    v_kind := null;
    v_services := '{}';
  elsif jsonb_typeof(choice) <> 'object' then
    raise exception 'import: invalid choice' using errcode = '22023';
  else
    v_kind := choice ->> 'kind';
    if v_kind = 'bundle' then
      v_choice_id := choice ->> 'id';
      v_plan := v_choice_id;
      v_services := case v_choice_id
        when 'launch' then array['presence', 'sites']
        when 'growth' then array['presence', 'sites', 'reach']
        when 'agency' then array['presence', 'sites', 'reach', 'flow']
      end;
    elsif v_kind = 'single' then
      v_choice_id := choice ->> 'id';
      v_plan := v_choice_id;
      if v_choice_id = any (all_services) then
        v_services := array[v_choice_id];
      end if;
    elsif v_kind = 'custom' then
      v_choice_id := null;
      v_plan := 'custom';
      if jsonb_typeof(choice -> 'services') = 'array'
         and jsonb_array_length(choice -> 'services') between 1 and 4
         and not exists (
           select 1 from jsonb_array_elements(choice -> 'services') e
           where jsonb_typeof(e) <> 'string' or not ((e #>> '{}') = any (all_services))
         ) then
        -- Canonical order, no duplicates.
        select array_agg(s order by array_position(all_services, s)) into v_services
        from (select distinct e #>> '{}' as s from jsonb_array_elements(choice -> 'services') e) d;
      end if;
    end if;
    if v_services is null or cardinality(v_services) = 0 then
      raise exception 'import: invalid choice' using errcode = '22023';
    end if;
  end if;

  v_with_site := 'sites' = any (v_services);
  v_site := nullif(p_payload ->> 'site', '');
  v_style := nullif(p_payload ->> 'style', '');
  if v_site is not null and v_site not in ('ecommerce', 'corporate', 'portfolio', 'booking', 'landing') then
    raise exception 'import: invalid site' using errcode = '22023';
  end if;
  if v_style is not null and v_style not in ('minimal', 'modern', '3d', 'cinematic', 'playful') then
    raise exception 'import: invalid style' using errcode = '22023';
  end if;
  if not v_with_site then
    v_site := null;
    v_style := null;
  end if;

  if p_payload ? 'brief' and jsonb_typeof(p_payload -> 'brief') <> 'string' then
    raise exception 'import: invalid brief' using errcode = '22023';
  end if;
  v_brief := nullif(btrim(coalesce(p_payload ->> 'brief', '')), '');
  if char_length(v_brief) > 8000 then
    raise exception 'import: invalid brief' using errcode = '22023';
  end if;

  v_lang := coalesce(p_payload ->> 'lang', 'en');
  if v_lang not in ('en', 'tr') then
    raise exception 'import: invalid lang' using errcode = '22023';
  end if;

  -- Idempotency: one import per user + key at a time; a repeat returns the first result.
  perform pg_advisory_xact_lock(hashtextextended('import_start_draft:' || uid::text || ':' || p_idempotency_key, 0));
  select s.workspace_id into existing
  from public.onboarding_submissions s
  where s.submitted_by = uid and s.idempotency_key = p_idempotency_key;
  if found then
    return existing;
  end if;

  -- Workspace, owner membership and default limits: the existing path.
  v_sector_label := case when v_sector = 'other' then v_sector_other else v_sector end;
  ws := public.create_workspace(v_name, v_needs_name, v_sector_label);

  insert into public.onboarding_submissions
    (workspace_id, draft_version, choice_kind, choice_id, site_type, design_style, brief, raw, submitted_by, idempotency_key)
  values (
    ws, 1, v_kind, coalesce(v_choice_id, v_plan), v_site, v_style, v_brief,
    jsonb_build_object(
      'v', 1,
      'savedAt', left(coalesce(p_payload ->> 'savedAt', ''), 40),
      'brand', jsonb_build_object('name', coalesce(v_name, ''), 'needsName', v_needs_name),
      'sector', v_sector,
      'sectorOther', coalesce(v_sector_other, ''),
      'choice', case when v_kind is null then null
                     when v_kind = 'custom' then jsonb_build_object('kind', v_kind, 'services', to_jsonb(v_services))
                     else jsonb_build_object('kind', v_kind, 'id', v_choice_id) end,
      'site', v_site,
      'style', v_style,
      'brief', coalesce(v_brief, ''),
      'lang', v_lang
    ),
    uid, p_idempotency_key
  );

  if v_kind is not null then
    insert into public.subscriptions (workspace_id, plan_id, services, status)
    values (ws, v_plan, v_services, 'pending');
  end if;

  -- The customer's answers as the first brand memory (source customer, not yet approved).
  v_profile := concat_ws(e'\n',
    case v_lang when 'tr' then 'Marka: ' else 'Brand: ' end
      || coalesce(v_name, case v_lang when 'tr' then 'İsim arıyor' else 'Needs a name' end),
    case when v_sector is null then null
         else case v_lang when 'tr' then 'Sektör: ' else 'Industry: ' end
           || case v_sector
                when 'other' then coalesce(v_sector_other, case v_lang when 'tr' then 'Diğer' else 'Other' end)
                when 'fashion' then case v_lang when 'tr' then 'Moda & Giyim' else 'Fashion & Apparel' end
                when 'beauty' then case v_lang when 'tr' then 'Güzellik & Kozmetik' else 'Beauty & Cosmetics' end
                when 'health' then case v_lang when 'tr' then 'Sağlık & Wellness' else 'Health & Wellness' end
                when 'food' then case v_lang when 'tr' then 'Restoran & Kafe' else 'Restaurant & Café' end
                when 'ecommerce' then case v_lang when 'tr' then 'E-ticaret' else 'E-commerce' end
                when 'real-estate' then case v_lang when 'tr' then 'Gayrimenkul' else 'Real Estate' end
                when 'tech' then case v_lang when 'tr' then 'Teknoloji & SaaS' else 'Technology & SaaS' end
              end
    end,
    case when v_kind is null then null
         else case v_lang when 'tr' then 'Seçim: ' else 'Chose: ' end
           || case v_plan
                when 'launch' then case v_lang when 'tr' then 'Başlangıç' else 'Launch' end
                when 'growth' then case v_lang when 'tr' then 'Büyüme' else 'Growth' end
                when 'agency' then case v_lang when 'tr' then 'Tam ajans' else 'Full agency' end
                when 'custom' then case v_lang when 'tr' then 'Özel seçim' else 'Custom selection' end
                else 'Sandy' || initcap(v_plan)
              end
           || ' (' || (select string_agg('Sandy' || initcap(s), ', ' order by o) from unnest(v_services) with ordinality u(s, o)) || ')'
    end,
    case when v_site is null then null
         else case v_lang when 'tr' then 'Web sitesi: ' else 'Website: ' end
           || case v_site
                when 'ecommerce' then case v_lang when 'tr' then 'E-ticaret' else 'E-commerce' end
                when 'corporate' then case v_lang when 'tr' then 'Kurumsal' else 'Corporate' end
                when 'portfolio' then case v_lang when 'tr' then 'Portföy' else 'Portfolio' end
                when 'booking' then case v_lang when 'tr' then 'Rezervasyon' else 'Booking' end
                when 'landing' then 'Landing page'
              end
    end,
    case when v_style is null then null
         else case v_lang when 'tr' then 'Tasarım tarzı: ' else 'Design style: ' end
           || case v_style
                when 'minimal' then case v_lang when 'tr' then 'Minimal & lüks' else 'Minimal & luxury' end
                when 'modern' then case v_lang when 'tr' then 'Modern & dinamik' else 'Modern & dynamic' end
                when '3d' then case v_lang when 'tr' then '3D deneyim' else '3D experience' end
                when 'cinematic' then case v_lang when 'tr' then 'Sinematik scroll' else 'Cinematic scroll' end
                when 'playful' then case v_lang when 'tr' then 'Eğlenceli & renkli' else 'Playful & colourful' end
              end
    end
  );

  insert into public.brand_memory (workspace_id, kind, title, body, source, created_by)
  values (ws, 'profile',
          case v_lang when 'tr' then 'Marka profili (başlangıç akışından)' else 'Brand profile (from the start flow)' end,
          v_profile, 'customer', uid);
  if v_brief is not null then
    insert into public.brand_memory (workspace_id, kind, title, body, source, created_by)
    values (ws, 'profile',
            case v_lang when 'tr' then 'Müşterinin kendi sözleriyle marka' else 'The brand in the customer''s words' end,
            v_brief, 'customer', uid);
  end if;

  return ws;
end;
$$;

-- Usage reservations ----------------------------------------------------------------------------
-- A model call reserves its estimated spend first; the reservation counts against the
-- monthly limits until it is settled (the real usage_event) or released. Unsettled ones
-- stop counting after 10 minutes and are deleted an hour later.

create table public.usage_reservations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  tokens bigint not null check (tokens >= 0),
  cost_usd numeric(12, 6) not null check (cost_usd >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
create index usage_reservations_ws on public.usage_reservations (workspace_id, expires_at);

create or replace function public.reserve_usage(p_workspace uuid, p_tokens bigint, p_cost numeric)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  lim public.workspace_limits;
  used_tokens bigint;
  used_cost numeric;
  held_tokens bigint;
  held_cost numeric;
  rid uuid;
begin
  if p_workspace is null or p_tokens is null or p_cost is null or p_tokens < 0 or p_cost < 0 then
    raise exception 'reserve_usage: invalid estimate' using errcode = '22023';
  end if;

  -- Concurrent reservations for one workspace queue up on this lock; each then sees the
  -- ones committed before it (read committed: a fresh snapshot per statement).
  select * into lim from public.workspace_limits l where l.workspace_id = p_workspace for update;
  if not found then
    raise exception 'limit:tokens' using errcode = '54000';  -- no limits row: no allowance
  end if;

  delete from public.usage_reservations r
  where r.workspace_id = p_workspace and r.expires_at < now() - interval '1 hour';

  select coalesce(sum(u.input_tokens::bigint + u.output_tokens), 0), coalesce(sum(u.cost_usd), 0)
    into used_tokens, used_cost
  from public.usage_events u
  where u.workspace_id = p_workspace and u.created_at >= date_trunc('month', now(), 'UTC');

  select coalesce(sum(r.tokens), 0), coalesce(sum(r.cost_usd), 0)
    into held_tokens, held_cost
  from public.usage_reservations r
  where r.workspace_id = p_workspace and r.expires_at > now();

  if used_tokens + held_tokens + p_tokens > lim.monthly_token_limit then
    raise exception 'limit:tokens' using errcode = '54000';
  end if;
  if used_cost + held_cost + p_cost > lim.monthly_cost_limit_usd then
    raise exception 'limit:cost' using errcode = '54000';
  end if;

  insert into public.usage_reservations (workspace_id, tokens, cost_usd)
  values (p_workspace, p_tokens, p_cost)
  returning id into rid;
  return rid;
end;
$$;

-- Records the real usage of a reserved call and drops the reservation. The workspace is the
-- reservation's; a task or step given must belong to it.
create or replace function public.settle_usage(
  p_reservation uuid, p_provider text, p_model text, p_input int, p_output int,
  p_cost numeric, p_task uuid default null, p_step uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
begin
  if p_provider is null or char_length(p_provider) not between 1 and 64
     or p_model is null or char_length(p_model) not between 1 and 128
     or coalesce(p_input, -1) < 0 or coalesce(p_output, -1) < 0 or coalesce(p_cost, -1) < 0 then
    raise exception 'settle_usage: invalid usage' using errcode = '22023';
  end if;

  delete from public.usage_reservations r where r.id = p_reservation returning r.workspace_id into ws;
  if ws is null then
    raise exception 'settle_usage: unknown reservation' using errcode = 'P0002';
  end if;

  if p_task is not null and not exists (
    select 1 from public.agent_tasks t where t.id = p_task and t.workspace_id = ws) then
    raise exception 'settle_usage: task outside the workspace' using errcode = '42501';
  end if;
  if p_step is not null and not exists (
    select 1 from public.agent_steps s where s.id = p_step and s.workspace_id = ws) then
    raise exception 'settle_usage: step outside the workspace' using errcode = '42501';
  end if;

  insert into public.usage_events (workspace_id, task_id, step_id, provider, model, input_tokens, output_tokens, cost_usd)
  values (ws, p_task, p_step, p_provider, p_model, p_input, p_output, p_cost);
end;
$$;

create or replace function public.release_usage(p_reservation uuid)
returns void
language sql security definer set search_path = '' as $$
  delete from public.usage_reservations r where r.id = p_reservation;
$$;

-- Rate limits ----------------------------------------------------------------------------------
-- Fixed windows per (bucket, key). Keys arrive hashed (lib/data/rateLimit.ts), never raw
-- addresses or e-mails.

create table public.rate_limit_hits (
  bucket text not null check (char_length(bucket) between 1 and 64),
  key text not null check (char_length(key) between 1 and 128),
  window_start timestamptz not null,
  expires_at timestamptz not null,
  hits integer not null default 1 check (hits >= 0),
  primary key (bucket, key, window_start)
);
create index rate_limit_hits_expires on public.rate_limit_hits (expires_at);

create or replace function public.hit_rate_limit(p_bucket text, p_key text, p_window_seconds int, p_max int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  now_epoch double precision := extract(epoch from clock_timestamp());
  win timestamptz;
  n integer;
begin
  if p_bucket is null or char_length(p_bucket) not between 1 and 64
     or p_key is null or char_length(p_key) not between 1 and 128
     or p_window_seconds is null or p_window_seconds not between 1 and 604800
     or p_max is null or p_max < 0 then
    raise exception 'hit_rate_limit: invalid arguments' using errcode = '22023';
  end if;

  win := to_timestamp(floor(now_epoch / p_window_seconds) * p_window_seconds);

  -- Old windows go (a few at a time, so one call never does much work).
  delete from public.rate_limit_hits h
  where h.ctid in (select h2.ctid from public.rate_limit_hits h2 where h2.expires_at < clock_timestamp() limit 200);

  insert into public.rate_limit_hits as h (bucket, key, window_start, expires_at, hits)
  values (p_bucket, p_key, win, win + make_interval(secs => p_window_seconds), 1)
  on conflict (bucket, key, window_start) do update set hits = h.hits + 1
  returning h.hits into n;

  return n <= p_max;
end;
$$;

-- Stale tasks -----------------------------------------------------------------------------------
-- A task left 'running' (the request that ran it died) would hold an open-task slot for
-- ever; the server calls this before it reports limits or tasks.

create or replace function public.fail_stale_tasks(p_workspace uuid, p_older_than interval default interval '10 minutes')
returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  if p_workspace is null or p_older_than is null or p_older_than < interval '0' then
    raise exception 'fail_stale_tasks: invalid arguments' using errcode = '22023';
  end if;

  with stale as (
    update public.agent_tasks t set status = 'failed'
    where t.workspace_id = p_workspace and t.status = 'running' and t.updated_at < now() - p_older_than
    returning t.id
  ), steps as (
    -- Data-modifying CTEs always run, referenced or not.
    update public.agent_steps s set status = 'failed'
    where s.workspace_id = p_workspace and s.status = 'running' and s.task_id in (select id from stale)
  )
  select count(*) into n from stale;
  return n;
end;
$$;

-- Contact messages ------------------------------------------------------------------------------

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company text check (char_length(company) <= 120),
  topic text not null check (char_length(topic) between 1 and 64),
  message text not null check (char_length(btrim(message)) between 1 and 5000),
  lang text not null default 'en' check (lang in ('en', 'tr')),
  ip_hash text check (char_length(ip_hash) <= 128),
  created_at timestamptz not null default now()
);
create index contact_messages_created on public.contact_messages (created_at);

-- Privileges -----------------------------------------------------------------------------------

revoke all on public.usage_reservations, public.rate_limit_hits, public.contact_messages
  from public, anon, authenticated;
grant all on public.usage_reservations, public.rate_limit_hits to service_role;
grant select, insert, delete on public.contact_messages to service_role;

alter table public.usage_reservations enable row level security;
alter table public.rate_limit_hits enable row level security;
alter table public.contact_messages enable row level security;
-- No policies: the browser roles hold no privileges and see nothing; service_role bypasses RLS.

revoke execute on function public.import_start_draft(jsonb, text) from public, anon;
grant execute on function public.import_start_draft(jsonb, text) to authenticated;

revoke execute on function public.reserve_usage(uuid, bigint, numeric) from public, anon, authenticated;
revoke execute on function public.settle_usage(uuid, text, text, int, int, numeric, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.release_usage(uuid) from public, anon, authenticated;
revoke execute on function public.hit_rate_limit(text, text, int, int) from public, anon, authenticated;
revoke execute on function public.fail_stale_tasks(uuid, interval) from public, anon, authenticated;
grant execute on function public.reserve_usage(uuid, bigint, numeric) to service_role;
grant execute on function public.settle_usage(uuid, text, text, int, int, numeric, uuid, uuid) to service_role;
grant execute on function public.release_usage(uuid) to service_role;
grant execute on function public.hit_rate_limit(text, text, int, int) to service_role;
grant execute on function public.fail_stale_tasks(uuid, interval) to service_role;
