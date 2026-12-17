-- Tests for db/migrations/0009_call_list.sql and 0011_call_team.sql (run by scripts/db/test-rls.sh after the billing
-- tests, in the same database: users A/B and the `t` helpers are there). Every check prints
-- "PASS: ..."; the first failure stops psql with a non-zero exit.

\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
reset role;

-- A is the manager (added by hand, as the doc says); B is a signed-in customer.
insert into public.internal_staff (user_id, role) values (t.id('user_a'), 'manager');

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
  select array_agg(place_id order by position) into got from public.pick_call_day('2026-12-14', t.id('user_a'), 3);
  -- The first of each province before the second of any.
  if got <> array['ChIJ_konya_000001', 'ChIJ_izmir_000001', 'ChIJ_bursa_000001'] then
    raise exception 'FAIL: picked %', got;
  end if;
  perform t.pass('pick: spread over the provinces, oldest first');
  select array_agg(place_id order by position) into got from public.pick_call_day('2026-12-14', t.id('user_a'), 30);
  if cardinality(got) <> 3 then raise exception 'FAIL: a second pick changed the day: %', got; end if;
  perform t.pass('pick: the day is picked once, later calls return it');
  select array_agg(place_id order by position) into got from public.extend_call_day('2026-12-14', t.id('user_a'), 1);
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
select t.raises('B cannot pick a day', 'select * from public.pick_call_day(''2026-12-15'', t.id(''user_b''), 5)', '42501');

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
  if public.record_call('ChIJ_izmir_000001', 'meeting_set', null, 'Demo Thursday 10:00', null, null, now() + interval '2 day', 240) <> 'meeting' then raise exception 'FAIL: meeting'; end if;
  if public.record_call('ChIJ_bursa_000001', 'do_not_call', p_talk_seconds => 30) <> 'refused' then raise exception 'FAIL: refused'; end if;
  -- Refused is for good: a later outcome doesn't bring it back.
  if public.record_call('ChIJ_bursa_000001', 'customer', p_talk_seconds => 60) <> 'refused' then raise exception 'FAIL: refused came back'; end if;
  perform t.pass('record: outcomes set the status; a refusal is for good');
  perform t.check('record: the logs are kept, with who and when',
    format('(select count(*) = 4 and bool_and(created_by = %L and called_at is not null) from public.call_logs)', t.id('user_a')));
  perform t.check('record: last called is set', '(select last_called_at is not null from public.call_leads where place_id = ''ChIJ_konya_000001'')');
end $$;
select t.raises('record: a "no" needs its reason', 'select public.record_call(''ChIJ_konya_000002'', ''no'', p_talk_seconds => 60)', '23514');
select t.raises('record: an unknown outcome is refused', 'select public.record_call(''ChIJ_konya_000002'', ''maybe'', p_talk_seconds => 60)', '23514');
select t.raises('record: an unknown place is refused', 'select public.record_call(''ChIJ_nowhere_00001'', ''busy'')', 'P0002');
select t.check('record: a "no" with its reason', 'public.record_call(''ChIJ_konya_000002'', ''no'', ''Zaten bir programı var'', p_talk_seconds => 90) = ''called''');
select t.allowed('notes: A adds a discovery note',
  'insert into public.call_discovery_notes (place_id, last_problem, accounting_software, can_export_excel) values (''ChIJ_izmir_000001'', ''Geçen ay un bitti'', ''Logo'', ''yes'')');
select t.denied('notes: written in A''s name only', format('insert into public.call_discovery_notes (place_id, created_by) values (''ChIJ_izmir_000001'', %L)', t.id('user_b')));

-- A refused place is never picked again ----------------------------------------------------------
reset role;
set role service_role;
do $$
declare got text[];
begin
  select array_agg(place_id) into got from public.pick_call_day('2026-12-15', t.id('user_a'), 50);
  if got <> array['ChIJ_konya_000003'] then raise exception 'FAIL: the next day picked %', got; end if;
  perform t.pass('pick: only places still new (called, meeting and refused ones are not picked)');
end $$;
reset role;

-- The team (0011): A manages, C calls, D closes; B is not on the team ------------------------------
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.check('team: A is the manager', 'public.call_role() = ''manager''');
select t.check('team: an e-mail with no account is reported', 'public.add_call_member(''nobody@example.test'', ''caller'') = ''no_account''');
select t.check('team: A adds C as a caller', 'public.add_call_member(''C@example.test'', ''caller'', ''Cem'') = ''added''');
select t.check('team: A adds D as a closer', 'public.add_call_member(''d@example.test'', ''closer'', ''Deniz'') = ''added''');
select t.raises('team: a bad role is refused', 'select public.add_call_member(''d@example.test'', ''boss'')', '22023');
select t.raises('team: the manager cannot take themselves off', format('select public.set_call_member(%L, null, null, false)', t.id('user_a')), '22023');
select t.sees('team: the manager sees the team with e-mails', 'select * from public.call_team()', 3);

do $$ begin perform t.as_user('user_c'); end $$;
select t.check('team: C is a caller', 'public.call_role() = ''caller''');
select t.raises('team: a caller cannot see the e-mails', 'select * from public.call_team()', '42501');
select t.raises('team: a caller cannot add people', 'select public.add_call_member(''b@example.test'', ''manager'')', '42501');
select t.raises('team: a caller cannot change roles', format('select public.set_call_member(%L, ''manager'')', t.id('user_c')), '42501');
select t.sees('team: everyone sees the names', 'select * from public.call_team_names()', 3);
select t.sees('team: C sees only their own staff row', 'select * from public.internal_staff', 1);
select t.sees('team: C sees no place yet', 'select * from public.call_leads', 0);

do $$ begin perform t.as_user('user_b'); end $$;
select t.raises('team: B (not on the team) sees no names', 'select * from public.call_team_names()', '42501');

-- Each caller's own list: nobody gets a place someone else has that day ---------------------------
reset role;
set role service_role;
insert into public.call_leads (place_id, province, category, found_at) values
  ('ChIJ_adana_000001', 'Adana', 'ambalaj toptancısı', now() - interval '1 hour'),
  ('ChIJ_adana_000002', 'Adana', 'ambalaj toptancısı', now() - interval '30 minutes'),
  ('ChIJ_mersin_00001', 'Mersin', 'ambalaj toptancısı', now());
do $$
declare got_c text[]; got_a text[];
begin
  select array_agg(place_id order by position) into got_c from public.pick_call_day('2026-12-16', t.id('user_c'), 2);
  select array_agg(place_id order by position) into got_a from public.pick_call_day('2026-12-16', t.id('user_a'), 5);
  if cardinality(got_c) <> 2 or got_c && got_a then raise exception 'FAIL: C % and A % share places', got_c, got_a; end if;
  if cardinality(got_c) + cardinality(got_a) <> 4 then raise exception 'FAIL: % + % places picked', got_c, got_a; end if;
  perform t.pass('lists: each person their own, no place on two lists the same day');
  select array_agg(place_id) into got_c from public.pick_call_day('2026-12-16', t.id('user_c'), 2);
  if cardinality(got_c) <> 2 then raise exception 'FAIL: C''s day changed'; end if;
  perform t.check('lists: a closer is a member, so the engine knows their role', format('public.call_member_role(%L) = ''closer''', t.id('user_d')));
  perform t.check('lists: B is not', format('public.call_member_role(%L) is null', t.id('user_b')));
end $$;
select t.raises('lists: someone off the team gets no list', format('select * from public.pick_call_day(''2026-12-16'', %L, 5)', t.id('user_b')), '42501');

-- A caller hands an interested place to a closer ---------------------------------------------------
set role authenticated;
do $$ begin perform t.as_user('user_c'); end $$;
select t.sees('C sees the places on their list', 'select * from public.call_leads', 2);
do $$
declare mine text[]; other text;
begin
  select array_agg(place_id order by position) into mine from public.call_day_list where day = '2026-12-16';
  select place_id into other from public.call_leads l where l.status = 'new' and l.place_id <> all (mine) limit 1;
  perform set_config('t.c1', mine[1], false);
  perform set_config('t.c2', mine[2], false);
end $$;
select t.raises('handoff: a closer must be picked', 'select public.record_call(current_setting(''t.c1''), ''interested'')', '22023');
select t.raises('handoff: only to a closer', format('select public.record_call(current_setting(''t.c1''), ''interested'', null, null, null, %L)', t.id('user_b')), '22023');
select t.raises('handoff: a caller cannot set the meeting', 'select public.record_call(current_setting(''t.c1''), ''meeting_set'', null, null, null, null, now() + interval ''1 day'', 60)', '42501');
select t.raises('callback: needs a date', 'select public.record_call(current_setting(''t.c2''), ''callback'', p_talk_seconds => 60)', '22023');
select t.raises('calls: a place not on C''s list is not C''s', 'select public.record_call(''ChIJ_konya_000001'', ''busy'')', '42501');
select t.check('handoff: C hands the first place to D',
  format('public.record_call(current_setting(''t.c1''), ''interested'', null, null, ''Excel ile sipariş veriyor'', %L, null, 420) = ''interested''', t.id('user_d')));
select t.check('callback: C will call the second again tomorrow',
  'public.record_call(current_setting(''t.c2''), ''callback'', null, null, null, null, now() + interval ''1 day'', 45) = ''callback''');
select t.raises('handoff: once handed over, it is the closer''s', 'select public.record_call(current_setting(''t.c1''), ''no_answer'')', '42501');
select t.check('logs: each call carries who and in which role',
  format('(select count(*) = 2 and bool_and(created_by = %L and role = ''caller'') from public.call_logs where created_by = %L)', t.id('user_c'), t.id('user_c')));

reset role;
set role service_role;
select t.check('callback: due the next day, on C''s list then', format(
  '(select count(*) from public.due_callbacks(%L, (now() + interval ''1 day'')::date)) = 1', t.id('user_c')));
select t.check('callback: not due today', format(
  '(select count(*) from public.due_callbacks(%L, (now() - interval ''1 day'')::date)) = 0', t.id('user_c')));
select t.check('details: D may see the handed place only', format(
  '(select count(*) from public.visible_call_places(%L, array[current_setting(''t.c1''), current_setting(''t.c2''), ''ChIJ_konya_000001''])) = 1', t.id('user_d')));

set role authenticated;
do $$ begin perform t.as_user('user_d'); end $$;
select t.sees('D (closer) sees the place handed to them, with C''s note', 'select * from public.call_logs where notes = ''Excel ile sipariş veriyor''', 1);
select t.sees('D sees no other place', 'select * from public.call_leads', 1);
select t.raises('closer: cannot hand over', format('select public.record_call(current_setting(''t.c1''), ''interested'', null, null, null, %L, null, 60)', t.id('user_d')), '42501');
select t.check('closer: D sets the meeting', 'public.record_call(current_setting(''t.c1''), ''meeting_set'', null, null, null, null, now() + interval ''3 day'', 600) = ''meeting''');
select t.check('closer: no answer keeps it a meeting', 'public.record_call(current_setting(''t.c1''), ''no_answer'') = ''meeting''');
select t.raises('closer: a lost deal needs its reason', 'select public.record_call(current_setting(''t.c1''), ''lost'', p_talk_seconds => 60)', '23514');
select t.check('closer: D wins it', 'public.record_call(current_setting(''t.c1''), ''customer'', p_talk_seconds => 900) = ''customer''');
select t.raises('duration: a call someone answered needs its minutes', 'select public.record_call(current_setting(''t.c1''), ''customer'')', '22023');
select t.check('duration: the talk is kept with the call', '(select talk_seconds from public.call_logs where outcome = ''customer'' and role = ''closer'') = 900');
select t.check('duration: none for a call nobody answered', '(select bool_and(talk_seconds is null) from public.call_logs where outcome = ''no_answer'')');
select t.sees('D sees no usage', 'select * from public.places_api_usage', 0);

-- Taken off: the history stays, the access goes ---------------------------------------------------
do $$ begin perform t.as_user('user_a'); end $$;
select t.allowed('team: the manager takes C off', format('select public.set_call_member(%L, null, null, false)', t.id('user_c')));
select t.sees('team: the manager still sees C''s calls', format('select * from public.call_logs where created_by = %L', t.id('user_c')), 2);
do $$ begin perform t.as_user('user_c'); end $$;
select t.check('team: C, taken off, is no longer staff', 'not public.is_internal_staff()');
select t.sees('team: C sees nothing any more', 'select * from public.call_leads', 0);
select t.raises('team: C cannot record', 'select public.record_call(current_setting(''t.c2''), ''busy'')', '42501');
reset role;

-- The leaderboard (0013): everyone's counts, most calls first ---------------------------------
set role authenticated;
do $$ begin perform t.as_user('user_d'); end $$;
select t.sees('board: D (closer) sees every active member (C was taken off)', 'select * from public.call_leaderboard(current_date - 1)', 2);
select t.check('board: most calls first',
  '(select bool_and(calls >= coalesce(next, 0)) from (select calls, lead(calls) over () as next from public.call_leaderboard(current_date - 1)) x)');
select t.check('board: counts and talk time add up',
  '(select calls = 3 and won = 1 and meetings = 1 and talk_seconds = 1500 from public.call_leaderboard(current_date - 1) where display_name = ''Deniz'')');
select t.raises('board: no far-off days', 'select * from public.call_leaderboard(current_date - 1000)', '22023');
do $$ begin perform t.as_user('user_b'); end $$;
select t.raises('board: not for outsiders', 'select * from public.call_leaderboard(current_date)', '42501');
reset role;

-- Paid by hand (0014): the manager opens a brand's bots until a day --------------------------
insert into public.workspaces (brand_name, created_by) values ('Manual Co', t.id('user_b'));
insert into t.ids select 'ws_man', id from public.workspaces where brand_name = 'Manual Co';
insert into public.memberships (workspace_id, user_id, role) values (t.id('ws_man'), t.id('user_b'), 'owner');
insert into public.bot_subscriptions (workspace_id, offer, bots, status, trial_ends_at)
  values (t.id('ws_man'), 'bots-people', array['assistant', 'knowledge'], 'trialing', now() + interval '2 days');
set role authenticated;
do $$ begin perform t.as_user('user_d'); end $$;
select t.raises('access: a closer cannot open bots',
  format('select public.grant_bot_access(%L, ''bots-people'', array[''assistant''], current_date + 30, null)', t.id('ws_man')), '42501');
select t.raises('access: a closer cannot list the brands', 'select * from public.bot_access_brands()', '42501');
do $$ begin perform t.as_user('user_b'); end $$;
select t.raises('access: a customer cannot open their own bots',
  format('select public.grant_bot_access(%L, ''bots-people'', array[''assistant''], current_date + 30, null)', t.id('ws_man')), '42501');
do $$ begin perform t.as_user('user_a'); end $$;
select t.check('access: the manager lists the brand with its owner and trial',
  format('(select owner_email is not null and status = ''trialing'' from public.bot_access_brands() where workspace_id = %L)', t.id('ws_man')));
select t.raises('access: no day in the past', format('select public.grant_bot_access(%L, ''bots-people'', array[''assistant''], current_date - 1, null)', t.id('ws_man')), '22023');
select t.raises('access: no day over 400 days ahead', format('select public.grant_bot_access(%L, ''bots-people'', array[''assistant''], current_date + 500, null)', t.id('ws_man')), '22023');
select t.raises('access: no unknown bot', format('select public.grant_bot_access(%L, ''bots-custom'', array[''nope''], current_date + 30, null)', t.id('ws_man')), '23514');
select t.allowed('access: the manager opens the set until a day',
  format('select public.grant_bot_access(%L, ''bots-custom'', array[''assistant'', ''invoices''], current_date + 30, ''Invoice 14'')', t.id('ws_man')));
reset role;
select t.check('access: the trial ended there, one live manual row',
  format('(select count(*) filter (where status = ''canceled'') = 1 and count(*) filter (where status = ''active'' and provider = ''manual'' and customer_ref = ''Invoice 14'') = 1 from public.bot_subscriptions where workspace_id = %L)', t.id('ws_man')));
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.allowed('access: extending updates the same row',
  format('select public.grant_bot_access(%L, ''bots-people'', array[''assistant'', ''knowledge''], current_date + 90, null)', t.id('ws_man')));
reset role;
select t.check('access: still one live row, longer, the new bots',
  format('(select count(*) = 1 and bool_and(offer = ''bots-people'' and current_period_end > now() + interval ''80 days'' and customer_ref is null) from public.bot_subscriptions where workspace_id = %L and status = ''active'')', t.id('ws_man')));
set role authenticated;
do $$ begin perform t.as_user('user_b'); end $$;
select t.sees('access: the customer sees their brand''s rows', format('select 1 from public.bot_subscriptions where workspace_id = %L', t.id('ws_man')), 2);
do $$ begin perform t.as_user('user_a'); end $$;
select t.check('access: ending it', format('public.end_bot_access(%L)', t.id('ws_man')));
select t.check('access: ending twice finds nothing', format('not public.end_bot_access(%L)', t.id('ws_man')));
reset role;
insert into public.workspaces (brand_name, created_by) values ('Card Co', t.id('user_b'));
insert into t.ids select 'ws_card', id from public.workspaces where brand_name = 'Card Co';
insert into public.bot_subscriptions (workspace_id, offer, bots, status, current_period_end, provider, provider_ref)
  values (t.id('ws_card'), 'bots-money', array['invoices'], 'active', now() + interval '20 days', 'iyzico', 'iyz-card-co');
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.raises('access: a brand paying through iyzico is left to iyzico',
  format('select public.grant_bot_access(%L, ''bots-money'', array[''invoices''], current_date + 30, null)', t.id('ws_card')), '55000');
select t.check('access: and end_bot_access leaves it alone', format('not public.end_bot_access(%L)', t.id('ws_card')));
reset role;

-- Notices sent once (0015) ---------------------------------------------------------------------
set role service_role;
do $$
begin
  if not public.claim_bot_notice(t.id('ws_man'), 'usage80', '2026-12') then raise exception 'FAIL: first notice claim refused'; end if;
  if public.claim_bot_notice(t.id('ws_man'), 'usage80', '2026-12') then raise exception 'FAIL: notice claimed twice'; end if;
  if not public.claim_bot_notice(t.id('ws_man'), 'usage80', '2027-01') then raise exception 'FAIL: next month refused'; end if;
  perform t.pass('notices: once per brand, kind and period');
  perform public.release_bot_notice(t.id('ws_man'), 'usage80', '2026-12');
  if not public.claim_bot_notice(t.id('ws_man'), 'usage80', '2026-12') then raise exception 'FAIL: not claimable after release'; end if;
  perform t.pass('notices: released when the e-mail could not go, claimed again');
end $$;
reset role;
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.raises('notices: not for signed-in users', format('select public.claim_bot_notice(%L, ''renewal'', ''2027-01-31'')', t.id('ws_man')), '42501');
select t.raises('notices: the table is closed to them', 'select * from public.bot_notices', '42501');
reset role;
