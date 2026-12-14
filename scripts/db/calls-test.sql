-- Tests for db/migrations/0009_call_list.sql (run by scripts/db/test-rls.sh after the billing
-- tests, in the same database: users A/B and the `t` helpers are there). Every check prints
-- "PASS: ..."; the first failure stops psql with a non-zero exit.

\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
reset role;

-- A is staff (added by hand, as the doc says); B is a signed-in customer.
insert into public.internal_staff (user_id) values (t.id('user_a'));

-- The engine (service role) finds places and picks a day -------------------------------------------
set role service_role;
insert into public.call_leads (place_id, province, category, found_at) values
  ('ChIJ_konya_000001', 'Konya', 'gıda toptancısı', now() - interval '3 day'),
  ('ChIJ_konya_000002', 'Konya', 'gıda toptancısı', now() - interval '2 day'),
  ('ChIJ_konya_000003', 'Konya', 'gıda toptancısı', now() - interval '1 day'),
  ('ChIJ_izmir_000001', 'İzmir', 'gıda toptancısı', now() - interval '1 day'),
  ('ChIJ_bursa_000001', 'Bursa', 'hırdavat toptancısı', now());
-- The same place found again by another search is not added twice.
insert into public.call_leads (place_id, province, category) values ('ChIJ_konya_000001', 'Konya', 'ambalaj toptancısı')
  on conflict (place_id) do nothing;
select t.check('leads: one row per place', '(select count(*) from public.call_leads) = 5');
select t.raises('leads: no name, address or phone can be kept', 'insert into public.call_leads (place_id, province, category, name) values (''ChIJ_x_0000000001'', ''Ankara'', ''x'', ''Acme'')', '42703');

do $$
declare got text[];
begin
  select array_agg(place_id order by position) into got from public.pick_call_day('2026-12-14', 3);
  -- The first of each province before the second of any.
  if got <> array['ChIJ_konya_000001', 'ChIJ_izmir_000001', 'ChIJ_bursa_000001'] then
    raise exception 'FAIL: picked %', got;
  end if;
  perform t.pass('pick: spread over the provinces, oldest first');
  select array_agg(place_id order by position) into got from public.pick_call_day('2026-12-14', 30);
  if cardinality(got) <> 3 then raise exception 'FAIL: a second pick changed the day: %', got; end if;
  perform t.pass('pick: the day is picked once, later calls return it');
  select array_agg(place_id order by position) into got from public.extend_call_day('2026-12-14', 1);
  if got <> array['ChIJ_konya_000002'] then raise exception 'FAIL: extended with %', got; end if;
  perform t.check('extend: added after the others', '(select position from public.call_day_list where place_id = ''ChIJ_konya_000002'') = 4');
end $$;

do $$
declare n int := 0;
begin
  for i in 1..5 loop
    if public.take_places_details('2026-12', 3) then n := n + 1; end if;
  end loop;
  if n <> 3 then raise exception 'FAIL: % calls taken under a cap of 3', n; end if;
  perform t.check('quota: stops at the cap', '(select details_count from public.places_api_usage where month = ''2026-12'') = 3');
  perform t.pass('quota: exactly the cap is taken');
end $$;

-- Who sees what -----------------------------------------------------------------------------------
set role authenticated;
do $$ begin perform t.as_user('user_b'); end $$;
select t.sees('B (not staff) sees no leads', 'select * from public.call_leads', 0);
select t.sees('B sees no day list', 'select * from public.call_day_list', 0);
select t.sees('B sees no usage', 'select * from public.places_api_usage', 0);
select t.check('B is not staff', 'not public.is_internal_staff()');
select t.raises('B cannot record a call', 'select public.record_call(''ChIJ_konya_000001'', ''no_answer'')', '42501', 'calls: not staff');
select t.denied('B cannot add a discovery note', 'insert into public.call_discovery_notes (place_id, last_problem) values (''ChIJ_konya_000001'', ''x'')');
select t.raises('B cannot make himself staff', format('insert into public.internal_staff (user_id) values (%L)', t.id('user_b')), '42501');
select t.raises('B cannot take quota', 'select public.take_places_details(''2026-12'', 999)', '42501');
select t.raises('B cannot pick a day', 'select * from public.pick_call_day(''2026-12-15'', 5)', '42501');

do $$ begin perform t.as_user(null); end $$;
set role anon;
select t.sees('anon sees no leads', 'select * from public.call_leads', 0);
select t.raises('anon cannot record a call', 'select public.record_call(''ChIJ_konya_000001'', ''no_answer'')', '42501');

set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.check('A is staff', 'public.is_internal_staff()');
select t.sees('A sees the leads', 'select * from public.call_leads', 5);
select t.sees('A sees the day list', 'select * from public.call_day_list where day = ''2026-12-14''', 4);
select t.denied('A cannot write a log directly', 'insert into public.call_logs (place_id, outcome) values (''ChIJ_konya_000001'', ''customer'')');
select t.denied('A cannot change a status directly', 'update public.call_leads set status = ''customer''');
select t.denied('A cannot touch the quota', 'update public.places_api_usage set details_count = 0');

-- Recording calls ---------------------------------------------------------------------------------
do $$
begin
  if public.record_call('ChIJ_konya_000001', 'no_answer') <> 'called' then raise exception 'FAIL: no answer'; end if;
  if public.record_call('ChIJ_izmir_000001', 'meeting_set', null, 'Demo Thursday 10:00') <> 'meeting' then raise exception 'FAIL: meeting'; end if;
  if public.record_call('ChIJ_bursa_000001', 'do_not_call') <> 'refused' then raise exception 'FAIL: refused'; end if;
  -- Refused is for good: a later outcome doesn't bring it back.
  if public.record_call('ChIJ_bursa_000001', 'customer') <> 'refused' then raise exception 'FAIL: refused came back'; end if;
  perform t.pass('record: outcomes set the status; a refusal is for good');
  perform t.check('record: the logs are kept, with who and when',
    format('(select count(*) = 4 and bool_and(created_by = %L and called_at is not null) from public.call_logs)', t.id('user_a')));
  perform t.check('record: last called is set', '(select last_called_at is not null from public.call_leads where place_id = ''ChIJ_konya_000001'')');
end $$;
select t.raises('record: a "no" needs its reason', 'select public.record_call(''ChIJ_konya_000002'', ''no'')', '23514');
select t.raises('record: an unknown outcome is refused', 'select public.record_call(''ChIJ_konya_000002'', ''maybe'')', '23514');
select t.raises('record: an unknown place is refused', 'select public.record_call(''ChIJ_nowhere_00001'', ''busy'')', 'P0002');
select t.check('record: a "no" with its reason', 'public.record_call(''ChIJ_konya_000002'', ''no'', ''Zaten bir programı var'') = ''called''');
select t.allowed('notes: A adds a discovery note',
  'insert into public.call_discovery_notes (place_id, last_problem, accounting_software, can_export_excel) values (''ChIJ_izmir_000001'', ''Geçen ay un bitti'', ''Logo'', ''yes'')');
select t.denied('notes: written in A''s name only', format('insert into public.call_discovery_notes (place_id, created_by) values (''ChIJ_izmir_000001'', %L)', t.id('user_b')));

-- A refused place is never picked again ----------------------------------------------------------
reset role;
set role service_role;
do $$
declare got text[];
begin
  select array_agg(place_id) into got from public.pick_call_day('2026-12-15', 50);
  if got <> array['ChIJ_konya_000003'] then raise exception 'FAIL: the next day picked %', got; end if;
  perform t.pass('pick: only places still new (called, meeting and refused ones are not picked)');
end $$;
reset role;
