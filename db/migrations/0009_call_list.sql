-- The daily call list (docs/call-list.md): an internal tool for the owner, not a bot for
-- customers. The bot engine finds wholesalers with Google Places (place IDs only) and picks
-- each weekday's list; the owner sees names and phone numbers fetched live, never stored, and
-- records each call here.
--
-- Google's rules (Places API policies): only place IDs may be kept indefinitely; names,
-- addresses and phone numbers must not be pre-fetched, cached or stored. So no table below has
-- a column for them. Province and category are ours: the search that found the place.
--
-- Access: only users listed in internal_staff (added by hand in the SQL editor, see the doc)
-- read these tables; calls are recorded through record_call. The engine writes with the
-- service role. lib/db/types.ts mirrors this.

-- Who may open the internal tools -------------------------------------------------------------
create table public.internal_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.internal_staff enable row level security;
revoke all on public.internal_staff from anon, authenticated;
grant select on public.internal_staff to authenticated;
grant all on public.internal_staff to service_role;
create policy "internal_staff: read own row" on public.internal_staff
  for select to authenticated using (user_id = auth.uid());

create function public.is_internal_staff() returns boolean
  language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.internal_staff where user_id = auth.uid()) $$;
revoke execute on function public.is_internal_staff() from public, anon;
grant execute on function public.is_internal_staff() to authenticated, service_role;

-- The places found ---------------------------------------------------------------------------------
create table public.call_leads (
  place_id text primary key check (place_id ~ '^[A-Za-z0-9_-]+$' and char_length(place_id) between 10 and 400),
  province text not null check (char_length(province) between 2 and 40),
  category text not null check (char_length(category) between 2 and 80),
  found_at timestamptz not null default now(),
  -- new: not called yet; called: called (no answer, busy or a no); meeting; customer;
  -- closed: Google says closed (or the place is gone); no_phone: Google has no number;
  -- refused: "don't call me again", for good.
  status text not null default 'new'
    check (status in ('new', 'called', 'meeting', 'customer', 'closed', 'no_phone', 'refused')),
  last_called_at timestamptz
);
create index call_leads_new on public.call_leads (status, found_at) where status = 'new';

-- Each call's outcome ------------------------------------------------------------------------------
create table public.call_logs (
  id bigint generated always as identity primary key,
  place_id text not null references public.call_leads (place_id) on delete cascade,
  called_at timestamptz not null default now(),
  outcome text not null check (outcome in ('no_answer', 'busy', 'meeting_set', 'no', 'do_not_call', 'customer')),
  no_reason text check (char_length(no_reason) <= 200),
  next_step text check (char_length(next_step) <= 500),
  notes text check (char_length(notes) <= 2000),
  created_by uuid references auth.users (id) on delete set null,
  check (outcome <> 'no' or char_length(coalesce(no_reason, '')) between 2 and 200)
);
create index call_logs_called_at on public.call_logs (called_at);
create index call_logs_place on public.call_logs (place_id, called_at);

-- What was learnt in a meeting call (the owner's own notes, kept with the place ID) ----------------
create table public.call_discovery_notes (
  id bigint generated always as identity primary key,
  place_id text not null references public.call_leads (place_id) on delete cascade,
  noted_at timestamptz not null default now(),
  last_problem text check (char_length(last_problem) <= 1000),
  current_solution text check (char_length(current_solution) <= 1000),
  its_cost text check (char_length(its_cost) <= 1000),
  last_stockout text check (char_length(last_stockout) <= 1000),
  how_orders_are_calculated text check (char_length(how_orders_are_calculated) <= 1000),
  accounting_software text check (char_length(accounting_software) <= 200),
  can_export_excel text check (can_export_excel in ('yes', 'no', 'unknown')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index call_discovery_notes_place on public.call_discovery_notes (place_id, noted_at);

-- Place Details calls per month (Google's free 1,000 a month: the engine stops at its cap) -------
create table public.places_api_usage (
  month text primary key check (month ~ '^\d{4}-\d{2}$'),  -- Google's month (US Pacific time)
  details_count int not null default 0 check (details_count >= 0)
);

-- The nightly search: which province and category were searched when ------------------------------
create table public.call_scan_progress (
  province text not null,
  category text not null,
  last_scanned_at timestamptz,
  found int not null default 0,
  page_token text check (char_length(page_token) <= 2000),  -- where an interrupted search stood
  primary key (province, category)
);

-- Each weekday's list: place IDs only (the details are fetched when the page opens) ----------------
create table public.call_days (
  day date primary key,
  picked_at timestamptz not null default now(),
  details_fetches int not null default 0 check (details_fetches >= 0)
);
create table public.call_day_list (
  day date not null references public.call_days (day) on delete cascade,
  place_id text not null references public.call_leads (place_id) on delete cascade,
  position int not null check (position between 1 and 1000),
  primary key (day, place_id)
);

-- Access ---------------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['call_leads', 'call_logs', 'call_discovery_notes', 'places_api_usage',
                           'call_scan_progress', 'call_days', 'call_day_list'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "%s: staff read" on public.%I for select to authenticated using (public.is_internal_staff())', t, t);
  end loop;
end $$;

grant insert (place_id, last_problem, current_solution, its_cost, last_stockout, how_orders_are_calculated,
              accounting_software, can_export_excel) on public.call_discovery_notes to authenticated;
create policy "call_discovery_notes: staff write" on public.call_discovery_notes
  for insert to authenticated with check (public.is_internal_staff() and created_by = auth.uid());

-- Recording a call: the log and the place's status together. "Don't call me again" is for good:
-- nothing later moves a refused place back into the lists.
create function public.record_call(p_place text, p_outcome text, p_no_reason text default null,
                                   p_next_step text default null, p_notes text default null)
  returns text
  language plpgsql security definer set search_path = ''
as $$
declare
  current_status text;
  next_status text;
begin
  if not public.is_internal_staff() then
    raise exception 'calls: not staff' using errcode = '42501';
  end if;
  select status into current_status from public.call_leads where place_id = p_place for update;
  if not found then
    raise exception 'calls: unknown place' using errcode = 'P0002';
  end if;
  insert into public.call_logs (place_id, outcome, no_reason, next_step, notes, created_by)
  values (p_place, p_outcome, nullif(btrim(p_no_reason), ''), nullif(btrim(p_next_step), ''),
          nullif(btrim(p_notes), ''), auth.uid());
  next_status := case p_outcome
    when 'meeting_set' then 'meeting'
    when 'customer' then 'customer'
    when 'do_not_call' then 'refused'
    else 'called' end;
  if current_status = 'refused' then
    next_status := 'refused';
  end if;
  update public.call_leads set status = next_status, last_called_at = now() where place_id = p_place;
  return next_status;
end $$;
revoke execute on function public.record_call(text, text, text, text, text) from public, anon;
grant execute on function public.record_call(text, text, text, text, text) to authenticated;

-- The engine's side (service role only) -------------------------------------------------------------

-- One Place Details call, if the month has room: true and counted, or false (the cap is reached).
create function public.take_places_details(p_month text, p_cap int) returns boolean
  language plpgsql security definer set search_path = ''
as $$
declare taken int;
begin
  insert into public.places_api_usage (month) values (p_month) on conflict (month) do nothing;
  update public.places_api_usage set details_count = details_count + 1
   where month = p_month and details_count < p_cap
  returning details_count into taken;
  return taken is not null;
end $$;

-- A day's list: picked once (the first call makes it, later calls return it). New places only,
-- spread over the provinces (the first of each province before the second of any).
create function public.pick_call_day(p_day date, p_count int)
  returns table (place_id text, "position" int)
  language plpgsql security definer set search_path = ''
as $$
begin
  if p_count < 1 or p_count > 200 then
    raise exception 'calls: bad count' using errcode = '22023';
  end if;
  insert into public.call_days (day) values (p_day) on conflict (day) do nothing;
  if found then
    insert into public.call_day_list (day, place_id, position)
    select p_day, l.place_id, row_number() over (order by l.rank_in_province, l.found_at, l.place_id)
      from (select c.place_id, c.found_at,
                   row_number() over (partition by c.province order by c.found_at, c.place_id) as rank_in_province
              from public.call_leads c where c.status = 'new') l
     order by l.rank_in_province, l.found_at, l.place_id
     limit p_count;
  end if;
  return query select d.place_id, d.position from public.call_day_list d where d.day = p_day order by d.position;
end $$;

-- More places for the day when some had to be skipped (closed, no phone).
create function public.extend_call_day(p_day date, p_count int)
  returns table (place_id text, "position" int)
  language plpgsql security definer set search_path = ''
as $$
declare start int;
begin
  if p_count < 1 or p_count > 200 then
    raise exception 'calls: bad count' using errcode = '22023';
  end if;
  perform 1 from public.call_days where day = p_day for update;
  if not found then
    raise exception 'calls: no such day' using errcode = 'P0002';
  end if;
  select coalesce(max(d.position), 0) into start from public.call_day_list d where d.day = p_day;
  return query
  insert into public.call_day_list (day, place_id, position)
  select p_day, l.place_id, start + row_number() over (order by l.rank_in_province, l.found_at, l.place_id)::int
    from (select c.place_id, c.found_at,
                 row_number() over (partition by c.province order by c.found_at, c.place_id) as rank_in_province
            from public.call_leads c
           where c.status = 'new'
             and not exists (select 1 from public.call_day_list x where x.day = p_day and x.place_id = c.place_id)) l
   order by l.rank_in_province, l.found_at, l.place_id
   limit p_count
  returning call_day_list.place_id, call_day_list.position;
end $$;

revoke execute on function public.take_places_details(text, int) from public, anon, authenticated;
revoke execute on function public.pick_call_day(date, int) from public, anon, authenticated;
revoke execute on function public.extend_call_day(date, int) from public, anon, authenticated;
grant execute on function public.take_places_details(text, int) to service_role;
grant execute on function public.pick_call_day(date, int) to service_role;
grant execute on function public.extend_call_day(date, int) to service_role;
