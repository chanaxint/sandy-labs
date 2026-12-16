-- The call list for a team (owner's brief, December 2026; docs/call-list.md "The team"):
-- the owner (manager) adds cold callers and closers; each caller gets their own list of new
-- places every weekday, nobody gets a place someone else has that day; a caller hands a
-- place that is interested to a closer, who sets the meeting and wins or loses it; a caller
-- can set a date to call back. Every call is logged with who made it, so the manager sees
-- each person's numbers. Still only place IDs and our own notes are kept (Places API policies).
-- lib/db/types.ts mirrors this.

-- The team -------------------------------------------------------------------------------------------
-- internal_staff becomes the team: the owner's existing row is the manager.
alter table public.internal_staff
  add column role text not null default 'manager' check (role in ('manager', 'caller', 'closer')),
  add column display_name text check (char_length(btrim(display_name)) between 1 and 80),
  add column active boolean not null default true;
alter table public.internal_staff alter column role set default 'caller';

-- Staff = an active member (a member taken off keeps their history but loses access).
create or replace function public.is_internal_staff() returns boolean
  language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.internal_staff where user_id = auth.uid() and active) $$;

-- The signed-in member's role, or null.
create function public.call_role() returns text
  language sql stable security definer set search_path = ''
as $$ select role from public.internal_staff where user_id = auth.uid() and active $$;
revoke execute on function public.call_role() from public, anon;
grant execute on function public.call_role() to authenticated, service_role;

create policy "internal_staff: manager reads all" on public.internal_staff
  for select to authenticated using (public.call_role() = 'manager');

-- The team as the manager sees it (with each member's sign-in e-mail).
create function public.call_team()
  returns table (user_id uuid, email text, display_name text, role text, active boolean, added_at timestamptz)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.call_role() is distinct from 'manager' then
    raise exception 'calls: managers only' using errcode = '42501';
  end if;
  return query
    select s.user_id, u.email::text, s.display_name, s.role, s.active, s.added_at
      from public.internal_staff s join auth.users u on u.id = s.user_id
     order by s.active desc, s.role, coalesce(s.display_name, u.email::text);
end $$;

-- Names only, for every member (a closer sees who handed a place over, a caller picks a closer).
create function public.call_team_names()
  returns table (user_id uuid, display_name text, role text, active boolean)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_internal_staff() then
    raise exception 'calls: not staff' using errcode = '42501';
  end if;
  return query
    select s.user_id, coalesce(s.display_name, split_part(u.email::text, '@', 1)), s.role, s.active
      from public.internal_staff s join auth.users u on u.id = s.user_id;
end $$;

-- Adding someone who has signed up on the site, by their e-mail (or changing their role/name).
create function public.add_call_member(p_email text, p_role text, p_name text default null)
  returns text
  language plpgsql security definer set search_path = ''
as $$
declare uid uuid;
begin
  if public.call_role() is distinct from 'manager' then
    raise exception 'calls: managers only' using errcode = '42501';
  end if;
  if p_role not in ('manager', 'caller', 'closer') then
    raise exception 'calls: bad role' using errcode = '22023';
  end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email)) limit 1;
  if uid is null then
    return 'no_account';
  end if;
  insert into public.internal_staff (user_id, role, display_name, active)
  values (uid, p_role, nullif(btrim(p_name), ''), true)
  on conflict (user_id) do update
    set role = excluded.role, active = true,
        display_name = coalesce(excluded.display_name, public.internal_staff.display_name);
  return 'added';
end $$;

-- Changing a member: role, name, taken off or back. A manager can't take themselves off or
-- step down (so there is always a manager).
create function public.set_call_member(p_user uuid, p_role text default null, p_name text default null, p_active boolean default null)
  returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  if public.call_role() is distinct from 'manager' then
    raise exception 'calls: managers only' using errcode = '42501';
  end if;
  if p_role is not null and p_role not in ('manager', 'caller', 'closer') then
    raise exception 'calls: bad role' using errcode = '22023';
  end if;
  if p_user = auth.uid() and (p_active is false or (p_role is not null and p_role <> 'manager')) then
    raise exception 'calls: a manager cannot take themselves off' using errcode = '22023';
  end if;
  update public.internal_staff
     set role = coalesce(p_role, role),
         display_name = case when p_name is null then display_name else nullif(btrim(p_name), '') end,
         active = coalesce(p_active, active)
   where user_id = p_user;
  if not found then
    raise exception 'calls: not a member' using errcode = 'P0002';
  end if;
end $$;

revoke execute on function public.call_team() from public, anon;
revoke execute on function public.call_team_names() from public, anon;
revoke execute on function public.add_call_member(text, text, text) from public, anon;
revoke execute on function public.set_call_member(uuid, text, text, boolean) from public, anon;
grant execute on function public.call_team() to authenticated;
grant execute on function public.call_team_names() to authenticated;
grant execute on function public.add_call_member(text, text, text) to authenticated;
grant execute on function public.set_call_member(uuid, text, text, boolean) to authenticated;

-- Places: who has them and where they stand -----------------------------------------------------
-- callback: a caller (owner_id) calls again on callback_at; interested: handed to a closer
-- (closer_id); meeting: the closer set a meeting (callback_at holds when); customer: won;
-- lost: the closer's "no".
alter table public.call_leads drop constraint call_leads_status_check;
alter table public.call_leads add constraint call_leads_status_check check (status in (
  'new', 'called', 'callback', 'interested', 'meeting', 'customer', 'lost', 'closed', 'no_phone', 'refused'));
alter table public.call_leads
  add column owner_id uuid references auth.users (id) on delete set null,
  add column closer_id uuid references auth.users (id) on delete set null,
  add column callback_at timestamptz,
  add column handed_at timestamptz;
create index call_leads_owner on public.call_leads (owner_id, status) where owner_id is not null;
create index call_leads_closer on public.call_leads (closer_id, status) where closer_id is not null;

alter table public.call_logs drop constraint call_logs_outcome_check;
alter table public.call_logs add constraint call_logs_outcome_check check (outcome in (
  'no_answer', 'busy', 'meeting_set', 'no', 'do_not_call', 'customer', 'interested', 'callback', 'lost'));
alter table public.call_logs
  add column role text check (role in ('manager', 'caller', 'closer')),
  add column closer_id uuid references auth.users (id) on delete set null,
  add column callback_at timestamptz,
  add constraint call_logs_lost_reason check (outcome <> 'lost' or char_length(coalesce(no_reason, '')) between 2 and 200);
create index call_logs_by on public.call_logs (created_by, called_at);

-- Each person's day list (replaces 0009's one list a day; nothing was kept in it yet) ------------
drop table public.call_day_list;
drop table public.call_days;
create table public.call_days (
  day date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  picked_at timestamptz not null default now(),
  details_fetches int not null default 0 check (details_fetches >= 0),
  primary key (day, user_id)
);
create table public.call_day_list (
  day date not null,
  user_id uuid not null,
  place_id text not null references public.call_leads (place_id) on delete cascade,
  position int not null check (position between 1 and 1000),
  -- One person a place a day.
  primary key (day, place_id),
  foreign key (day, user_id) references public.call_days (day, user_id) on delete cascade
);
create index call_day_list_user on public.call_day_list (user_id, day);
alter table public.call_days enable row level security;
alter table public.call_day_list enable row level security;
revoke all on public.call_days, public.call_day_list from anon, authenticated;
grant select on public.call_days, public.call_day_list to authenticated;
grant all on public.call_days, public.call_day_list to service_role;
create policy "call_days: own or manager" on public.call_days for select to authenticated
  using (public.is_internal_staff() and (user_id = auth.uid() or public.call_role() = 'manager'));
create policy "call_day_list: own or manager" on public.call_day_list for select to authenticated
  using (public.is_internal_staff() and (user_id = auth.uid() or public.call_role() = 'manager'));

-- Who sees which place ---------------------------------------------------------------------------
-- The manager: all. A caller: the places on their lists, their call-backs and the ones they
-- handed over. A closer: the places handed to them. Anyone: places they logged a call on.
create function public.can_see_call_place(p_user uuid, p_place text) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.internal_staff s where s.user_id = p_user and s.active and s.role = 'manager')
      or exists (select 1 from public.internal_staff s where s.user_id = p_user and s.active) and (
           exists (select 1 from public.call_leads l where l.place_id = p_place and (l.owner_id = p_user or l.closer_id = p_user))
        or exists (select 1 from public.call_day_list d where d.place_id = p_place and d.user_id = p_user)
        or exists (select 1 from public.call_logs g where g.place_id = p_place and g.created_by = p_user))
$$;
revoke execute on function public.can_see_call_place(uuid, text) from public, anon, authenticated;
grant execute on function public.can_see_call_place(uuid, text) to service_role;

create function public.can_see_call_place(p_place text) returns boolean
  language sql stable security definer set search_path = ''
as $$ select public.can_see_call_place(auth.uid(), p_place) $$;
revoke execute on function public.can_see_call_place(text) from public, anon;
grant execute on function public.can_see_call_place(text) to authenticated;

drop policy "call_leads: staff read" on public.call_leads;
create policy "call_leads: by role" on public.call_leads for select to authenticated
  using (public.can_see_call_place(place_id));
drop policy "call_logs: staff read" on public.call_logs;
create policy "call_logs: by role" on public.call_logs for select to authenticated
  using (public.can_see_call_place(place_id));
drop policy "call_discovery_notes: staff read" on public.call_discovery_notes;
create policy "call_discovery_notes: by role" on public.call_discovery_notes for select to authenticated
  using (public.can_see_call_place(place_id));
drop policy "call_discovery_notes: staff write" on public.call_discovery_notes;
create policy "call_discovery_notes: by role write" on public.call_discovery_notes for insert to authenticated
  with check (public.can_see_call_place(place_id) and created_by = auth.uid());
-- The month's Google count and the night search: the manager's to see.
drop policy "places_api_usage: staff read" on public.places_api_usage;
create policy "places_api_usage: manager" on public.places_api_usage for select to authenticated
  using (public.call_role() = 'manager');
drop policy "call_scan_progress: staff read" on public.call_scan_progress;
create policy "call_scan_progress: manager" on public.call_scan_progress for select to authenticated
  using (public.call_role() = 'manager');

-- Recording a call -----------------------------------------------------------------------------------
drop function public.record_call(text, text, text, text, text);

create function public.record_call(p_place text, p_outcome text, p_no_reason text default null,
                                   p_next_step text default null, p_notes text default null,
                                   p_closer uuid default null, p_when timestamptz default null)
  returns text
  language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_role text := public.call_role();
  lead public.call_leads%rowtype;
  closer_stage boolean;
  next_status text;
begin
  if my_role is null then
    raise exception 'calls: not staff' using errcode = '42501';
  end if;
  select * into lead from public.call_leads where place_id = p_place for update;
  if not found then
    raise exception 'calls: unknown place' using errcode = 'P0002';
  end if;
  if not public.can_see_call_place(me, p_place) then
    raise exception 'calls: not yours' using errcode = '42501';
  end if;
  closer_stage := lead.status in ('interested', 'meeting', 'customer', 'lost');

  -- What each role may record.
  if my_role = 'caller' and p_outcome in ('meeting_set', 'customer', 'lost') then
    raise exception 'calls: for closers' using errcode = '42501';
  end if;
  if my_role = 'closer' and p_outcome = 'interested' then
    raise exception 'calls: for callers' using errcode = '42501';
  end if;
  if my_role = 'caller' and closer_stage then
    raise exception 'calls: handed over already' using errcode = '42501';
  end if;
  if p_outcome = 'interested' and not exists (
       select 1 from public.internal_staff s where s.user_id = p_closer and s.active and s.role in ('closer', 'manager')) then
    raise exception 'calls: pick a closer' using errcode = '22023';
  end if;
  if p_outcome in ('callback', 'meeting_set') and (p_when is null or p_when < now() - interval '1 day' or p_when > now() + interval '1 year') then
    raise exception 'calls: pick a date' using errcode = '22023';
  end if;

  insert into public.call_logs (place_id, outcome, no_reason, next_step, notes, created_by, role, closer_id, callback_at)
  values (p_place, p_outcome, nullif(btrim(p_no_reason), ''), nullif(btrim(p_next_step), ''),
          nullif(btrim(p_notes), ''), me, my_role,
          case when p_outcome = 'interested' then p_closer end,
          case when p_outcome in ('callback', 'meeting_set') then p_when end);

  if lead.status = 'refused' then
    next_status := 'refused';
  else
    next_status := case p_outcome
      when 'do_not_call' then 'refused'
      when 'interested' then 'interested'
      when 'meeting_set' then 'meeting'
      when 'customer' then 'customer'
      when 'lost' then 'lost'
      when 'callback' then case when closer_stage then lead.status else 'callback' end
      when 'no' then case when closer_stage then 'lost' else 'called' end
      else case when closer_stage then lead.status else 'called' end  -- no answer, busy
    end;
  end if;

  update public.call_leads set
    status = next_status,
    last_called_at = now(),
    owner_id = case
      when p_outcome in ('callback', 'interested') and not closer_stage then me
      else owner_id end,
    closer_id = case when p_outcome = 'interested' then p_closer else closer_id end,
    handed_at = case when p_outcome = 'interested' then now() else handed_at end,
    callback_at = case
      when p_outcome in ('callback', 'meeting_set') then p_when
      when next_status in ('called', 'customer', 'lost', 'refused') then null
      else callback_at end
  where place_id = p_place;
  return next_status;
end $$;
revoke execute on function public.record_call(text, text, text, text, text, uuid, timestamptz) from public, anon;
grant execute on function public.record_call(text, text, text, text, text, uuid, timestamptz) to authenticated;

-- The engine's side (service role only) -----------------------------------------------------------

-- A member's role for the engine (null: not an active member).
create function public.call_member_role(p_user uuid) returns text
  language sql stable security definer set search_path = ''
as $$ select role from public.internal_staff where user_id = p_user and active $$;

-- A person's day list: picked once (later calls return it). New places only, none that someone
-- else has that day, spread over the provinces (the first of each province before the second).
drop function public.pick_call_day(date, int);
drop function public.extend_call_day(date, int);

create function public.pick_call_day(p_day date, p_user uuid, p_count int)
  returns table (place_id text, "position" int)
  language plpgsql security definer set search_path = ''
as $$
begin
  if p_count < 1 or p_count > 200 then
    raise exception 'calls: bad count' using errcode = '22023';
  end if;
  if public.call_member_role(p_user) is null then
    raise exception 'calls: not a member' using errcode = '42501';
  end if;
  -- One picker at a time, so two people never get the same place.
  perform pg_advisory_xact_lock(hashtext('call_day_pick'));
  insert into public.call_days (day, user_id) values (p_day, p_user) on conflict (day, user_id) do nothing;
  if found then
    insert into public.call_day_list (day, user_id, place_id, position)
    select p_day, p_user, l.place_id, row_number() over (order by l.rank_in_province, l.found_at, l.place_id)
      from (select c.place_id, c.found_at,
                   row_number() over (partition by c.province order by c.found_at, c.place_id) as rank_in_province
              from public.call_leads c
             where c.status = 'new'
               and not exists (select 1 from public.call_day_list x where x.day = p_day and x.place_id = c.place_id)) l
     order by l.rank_in_province, l.found_at, l.place_id
     limit p_count;
  end if;
  return query select d.place_id, d.position from public.call_day_list d
                where d.day = p_day and d.user_id = p_user order by d.position;
end $$;

-- More places for a person's day when some had to be skipped (closed, no phone).
create function public.extend_call_day(p_day date, p_user uuid, p_count int)
  returns table (place_id text, "position" int)
  language plpgsql security definer set search_path = ''
as $$
declare start int;
begin
  if p_count < 1 or p_count > 200 then
    raise exception 'calls: bad count' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('call_day_pick'));
  perform 1 from public.call_days where day = p_day and user_id = p_user;
  if not found then
    raise exception 'calls: no such day' using errcode = 'P0002';
  end if;
  select coalesce(max(d.position), 0) into start from public.call_day_list d where d.day = p_day and d.user_id = p_user;
  return query
  insert into public.call_day_list (day, user_id, place_id, position)
  select p_day, p_user, l.place_id, start + row_number() over (order by l.rank_in_province, l.found_at, l.place_id)::int
    from (select c.place_id, c.found_at,
                 row_number() over (partition by c.province order by c.found_at, c.place_id) as rank_in_province
            from public.call_leads c
           where c.status = 'new'
             and not exists (select 1 from public.call_day_list x where x.day = p_day and x.place_id = c.place_id)) l
   order by l.rank_in_province, l.found_at, l.place_id
   limit p_count
  returning call_day_list.place_id, call_day_list.position;
end $$;

-- A caller's call-backs due by the end of a day (Istanbul time), oldest first.
create function public.due_callbacks(p_user uuid, p_day date, p_limit int default 50)
  returns table (place_id text)
  language sql stable security definer set search_path = ''
as $$
  select l.place_id from public.call_leads l
   where l.owner_id = p_user and l.status = 'callback'
     and l.callback_at < ((p_day + 1)::timestamp at time zone 'Europe/Istanbul')
   order by l.callback_at, l.place_id
   limit least(greatest(p_limit, 1), 200)
$$;

-- Of these places, the ones this person may see (the engine fetches details only for those).
create function public.visible_call_places(p_user uuid, p_ids text[])
  returns table (place_id text)
  language sql stable security definer set search_path = ''
as $$
  select x from unnest(p_ids[1:200]) as x where public.can_see_call_place(p_user, x)
$$;

revoke execute on function public.call_member_role(uuid) from public, anon, authenticated;
revoke execute on function public.pick_call_day(date, uuid, int) from public, anon, authenticated;
revoke execute on function public.extend_call_day(date, uuid, int) from public, anon, authenticated;
revoke execute on function public.due_callbacks(uuid, date, int) from public, anon, authenticated;
revoke execute on function public.visible_call_places(uuid, text[]) from public, anon, authenticated;
grant execute on function public.call_member_role(uuid) to service_role;
grant execute on function public.pick_call_day(date, uuid, int) to service_role;
grant execute on function public.extend_call_day(date, uuid, int) to service_role;
grant execute on function public.due_callbacks(uuid, date, int) to service_role;
grant execute on function public.visible_call_places(uuid, text[]) to service_role;
