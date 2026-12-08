-- Tests for db/migrations/0003_launch_integration.sql (run by scripts/db/test-rls.sh after
-- rls-test.sql, in the same database: the `t` helpers, users A/B and their workspaces are
-- there). Users C and D are added here. Every check prints "PASS: ..."; the first failure
-- raises an exception and psql stops with a non-zero exit.

\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

-- More helpers ------------------------------------------------------------------------------------

-- The statement must fail with this SQLSTATE (and, when given, exactly this message).
create function t.raises(label text, stmt text, state text, msg text default null) returns void
language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = state and (msg is null or sqlerrm = msg) then
      raise notice 'PASS: % (refused: % %)', label, sqlstate, sqlerrm;
      return;
    end if;
    raise exception 'FAIL: % - expected % %, got % %', label, state, coalesce(msg, ''), sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % - statement succeeded', label;
end;
$$;

-- The condition (a boolean query) must be true.
create function t.check(label text, cond text) returns void language plpgsql as $$
declare
  ok boolean;
begin
  execute format('select (%s)', cond) into ok;
  if ok is not true then
    raise exception 'FAIL: % - % is %', label, cond, coalesce(ok::text, 'null');
  end if;
  raise notice 'PASS: %', label;
end;
$$;

-- A valid start draft (lib/site/start.ts StartDraft v1 + lang), with overrides merged on top.
create function t.draft(overrides jsonb default '{}') returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'v', 1,
    'savedAt', '2026-12-01T10:00:00.000Z',
    'brand', jsonb_build_object('name', 'Cedar Tea', 'needsName', false),
    'sector', 'food',
    'sectorOther', '',
    'choice', jsonb_build_object('kind', 'bundle', 'id', 'launch'),
    'site', 'corporate',
    'style', 'minimal',
    'brief', 'Small-batch tea from the Black Sea.',
    'finished', true,
    'lang', 'tr'
  ) || overrides;
$$;

create function t.as_user(n text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(t.id(n)::text, ''), false);
end;
$$;

grant execute on all functions in schema t to anon, authenticated, service_role;

insert into t.ids values
  ('user_c', '00000000-0000-4000-a000-00000000000c'),
  ('user_d', '00000000-0000-4000-a000-00000000000d');
insert into auth.users (id, email) values (t.id('user_c'), 'c@example.test'), (t.id('user_d'), 'd@example.test');

-- import_start_draft ------------------------------------------------------------------------------
set role authenticated;
do $$ begin perform t.as_user('user_c'); end $$;

insert into t.ids select 'ws_c', public.import_start_draft(t.draft(), 'key-cedar-0001');

do $$
declare
  ws uuid := t.id('ws_c');
  c uuid := t.id('user_c');
begin
  perform t.check('import: returns a workspace C can read', format('exists (select 1 from public.workspaces where id = %L and brand_name = ''Cedar Tea'' and sector = ''food'' and created_by = %L)', ws, c));
  perform t.sees('import: C is the owner',
    format('select 1 from public.memberships where workspace_id = %L and user_id = %L and role = ''owner''', ws, c), 1);
  perform t.sees('import: default limits added',
    format('select 1 from public.workspace_limits where workspace_id = %L and monthly_token_limit = 200000', ws), 1);
  perform t.sees('import: one submission with its key, sent by C',
    format('select 1 from public.onboarding_submissions where workspace_id = %L and idempotency_key = ''key-cedar-0001'' and submitted_by = %L and choice_kind = ''bundle'' and choice_id = ''launch'' and site_type = ''corporate'' and design_style = ''minimal''', ws, c), 1);
  perform t.sees('import: a pending launch subscription with presence + sites',
    format('select 1 from public.subscriptions where workspace_id = %L and plan_id = ''launch'' and services = array[''presence'', ''sites''] and status = ''pending''', ws), 1);
  perform t.sees('import: profile and brief as customer memory by C, not approved',
    format('select 1 from public.brand_memory where workspace_id = %L and kind = ''profile'' and source = ''customer'' and created_by = %L and approved_by is null', ws, c), 2);
  perform t.check('import: the profile is written in the draft''s language',
    format('(select body from public.brand_memory where workspace_id = %L and title like ''Marka profili%%'') = %L', ws,
      e'Marka: Cedar Tea\nSektör: Restoran & Kafe\nSeçim: Başlangıç (SandyPresence, SandySites)\nWeb sitesi: Kurumsal\nTasarım tarzı: Minimal & lüks'));
end $$;

-- Same key again: same workspace, nothing new.
do $$
declare
  again uuid;
begin
  again := public.import_start_draft(t.draft(), 'key-cedar-0001');
  if again <> t.id('ws_c') then
    raise exception 'FAIL: import repeat returned % instead of %', again, t.id('ws_c');
  end if;
  perform t.pass('import: the same key returns the same workspace id');
  perform t.sees('import: the repeat created no workspace',
    format('select 1 from public.workspaces where created_by = %L', t.id('user_c')), 1);
  perform t.sees('import: the repeat created no submission, subscription or memory',
    format('select 1 from public.onboarding_submissions s, public.subscriptions p, public.brand_memory m where s.workspace_id = %1$L and p.workspace_id = %1$L and m.workspace_id = %1$L', t.id('ws_c')), 2);
end $$;

-- Invalid drafts: refused with 22023, nothing written.
do $$
declare
  bad jsonb;
  i int := 0;
  long_name text := repeat('n', 121);
begin
  foreach bad in array array[
    t.draft('{"v": 2}'),
    t.draft() - 'brand',
    t.draft(jsonb_build_object('brand', jsonb_build_object('name', long_name, 'needsName', false))),
    t.draft('{"brand": {"name": "X", "needsName": "yes"}}'),
    t.draft('{"sector": "cars"}'),
    t.draft('{"sector": 7}'),
    t.draft(jsonb_build_object('sectorOther', repeat('s', 121))),
    t.draft('{"choice": {"kind": "bundle", "id": "gold"}}'),
    t.draft('{"choice": {"kind": "single", "id": "seo"}}'),
    t.draft('{"choice": {"kind": "custom", "services": ["seo"]}}'),
    t.draft('{"choice": {"kind": "custom", "services": []}}'),
    t.draft('{"choice": {"kind": "custom", "services": [1]}}'),
    t.draft('{"choice": {"kind": "rental", "id": "launch"}}'),
    t.draft('{"choice": "launch"}'),
    t.draft('{"site": "castle"}'),
    t.draft('{"style": "brutal"}'),
    t.draft(jsonb_build_object('brief', repeat('b', 8001))),
    t.draft('{"brief": 12}'),
    t.draft('{"lang": "de"}'),
    t.draft(jsonb_build_object('padding', repeat('p', 40000))),
    '[1, 2]'::jsonb,
    null::jsonb
  ] loop
    i := i + 1;
    perform t.raises(format('import: invalid draft #%s refused', i),
      format('select public.import_start_draft(%L::jsonb, %L)', bad, 'key-invalid-' || i), '22023');
  end loop;
  perform t.raises('import: a too-short idempotency key is refused',
    format('select public.import_start_draft(%L::jsonb, ''short'')', t.draft()), '22023');
  perform t.raises('import: a missing idempotency key is refused',
    format('select public.import_start_draft(%L::jsonb, null)', t.draft()), '22023');
  perform t.sees('import: invalid drafts wrote nothing',
    format('select 1 from public.workspaces where created_by = %L', t.id('user_c')), 1);
end $$;

-- Services come from the server's mapping, whatever the payload says.
do $$
declare
  ws uuid;
begin
  ws := public.import_start_draft(
    t.draft('{"choice": {"kind": "bundle", "id": "launch", "services": ["presence", "sites", "reach", "flow"]}, "services": ["flow"], "status": "active"}'),
    'key-lies-0001');
  perform t.sees('import: a bundle''s services are derived (payload''s list ignored), status pending',
    format('select 1 from public.subscriptions where workspace_id = %L and services = array[''presence'', ''sites''] and status = ''pending''', ws), 1);

  ws := public.import_start_draft(
    t.draft('{"choice": {"kind": "single", "id": "reach", "services": ["presence", "sites", "reach", "flow"]}}'),
    'key-lies-0002');
  perform t.sees('import: a single service gives just that service; no site answers without SandySites',
    format('select 1 from public.subscriptions p join public.onboarding_submissions s using (workspace_id) where p.workspace_id = %L and p.plan_id = ''reach'' and p.services = array[''reach''] and s.site_type is null and s.design_style is null', ws), 1);

  ws := public.import_start_draft(
    t.draft('{"choice": {"kind": "custom", "id": "agency", "services": ["flow", "reach", "flow"]}}'),
    'key-lies-0003');
  perform t.sees('import: a custom set is checked, deduplicated and ordered (plan custom)',
    format('select 1 from public.subscriptions where workspace_id = %L and plan_id = ''custom'' and services = array[''reach'', ''flow'']', ws), 1);

  ws := public.import_start_draft(
    t.draft('{"choice": {"kind": "bundle", "id": "agency"}, "brand": {"name": "Ignored", "needsName": true}, "brief": "   ", "lang": "en", "sector": "other", "sectorOther": "Pottery"}'),
    'key-lies-0004');
  perform t.sees('import: agency = all four services',
    format('select 1 from public.subscriptions where workspace_id = %L and services = array[''presence'', ''sites'', ''reach'', ''flow'']', ws), 1);
  perform t.sees('import: "I need a name" drops the name; "other" uses the written industry',
    format('select 1 from public.workspaces where id = %L and brand_name is null and needs_name and sector = ''Pottery''', ws), 1);
  perform t.sees('import: a blank brief adds no brief memory',
    format('select 1 from public.brand_memory where workspace_id = %L', ws), 1);

  ws := public.import_start_draft(t.draft('{"choice": null}'), 'key-nochoice-01');
  perform t.sees('import: no choice, no subscription',
    format('select 1 from public.subscriptions where workspace_id = %L', ws), 0);
end $$;

-- Another user with the same key gets their own workspace.
do $$ begin perform t.as_user('user_d'); end $$;
insert into t.ids select 'ws_d', public.import_start_draft(t.draft(), 'key-cedar-0001');
do $$
begin
  perform t.check('import: D''s same key gives D''s own workspace', format('%L::uuid <> %L::uuid', t.id('ws_d'), t.id('ws_c')));
  perform t.sees('import: D owns it', format('select 1 from public.memberships where workspace_id = %L and user_id = %L and role = ''owner''', t.id('ws_d'), t.id('user_d')), 1);
  perform t.sees('import: D cannot see C''s workspace', format('select 1 from public.workspaces where id = %L', t.id('ws_c')), 0);
  perform t.denied('import: the browser cannot write an idempotency key itself',
    format('insert into public.onboarding_submissions (workspace_id, draft_version, raw, idempotency_key) values (%L, 1, ''{}'', ''key-forged-0001'')', t.id('ws_d')),
    array['42501']);
end $$;

-- Not signed in.
do $$ begin perform t.as_user('nobody'); end $$;
do $$
begin
  perform t.raises('import: refused without a signed-in user',
    format('select public.import_start_draft(%L::jsonb, ''key-anon-00001'')', t.draft()), '42501');
end $$;
reset role;

-- Nothing partial: a failure after the workspace insert rolls everything back.
create function t.boom() returns trigger language plpgsql as $$
begin
  if new.body like '%BOOM%' then
    raise exception 'boom';
  end if;
  return new;
end;
$$;
create trigger t_boom before insert on public.brand_memory for each row execute function t.boom();

set role authenticated;
do $$ begin perform t.as_user('user_c'); end $$;
do $$
declare
  before_ws bigint;
  before_sub bigint;
begin
  select count(*) into before_ws from public.workspaces;
  select count(*) into before_sub from public.subscriptions;
  perform t.raises('import: a failing memory write fails the import',
    format('select public.import_start_draft(%L::jsonb, ''key-boom-00001'')', t.draft('{"brief": "BOOM"}')), 'P0001', 'boom');
  perform t.check('import: nothing partial after a failure (no workspace, subscription or submission)',
    format('(select count(*) from public.workspaces) = %s and (select count(*) from public.subscriptions) = %s and not exists (select 1 from public.onboarding_submissions where idempotency_key = ''key-boom-00001'')',
      before_ws, before_sub));
end $$;
reset role;
drop trigger t_boom on public.brand_memory;

do $$
begin
  perform t.sees('import: superuser view: no workspace without an owner',
    'select 1 from public.workspaces w where not exists (select 1 from public.memberships m where m.workspace_id = w.id and m.role = ''owner'')', 0);
end $$;

-- Usage reservations ------------------------------------------------------------------------------
set role service_role;
do $$ begin perform t.as_user('nobody'); end $$;

do $$
declare
  ws uuid := t.id('ws_c');
  r1 uuid;
  r2 uuid;
  r3 uuid;
  n bigint;
begin
  update public.workspace_limits set monthly_token_limit = 1000, monthly_cost_limit_usd = 1 where workspace_id = ws;

  r1 := public.reserve_usage(ws, 400, 0.10);
  r2 := public.reserve_usage(ws, 400, 0.10);
  perform t.pass('reserve: two reservations within the allowance');
  perform t.raises('reserve: the third would pass the token limit',
    format('select public.reserve_usage(%L, 300, 0.10)', ws), '54000', 'limit:tokens');
  perform t.raises('reserve: the cost limit is enforced too',
    format('select public.reserve_usage(%L, 10, 0.90)', ws), '54000', 'limit:cost');
  perform t.raises('reserve: a negative estimate is refused',
    format('select public.reserve_usage(%L, -1, 0)', ws), '22023');

  perform public.release_usage(r2);
  perform t.check('release: the reservation is gone', format('not exists (select 1 from public.usage_reservations where id = %L)', r2));
  r3 := public.reserve_usage(ws, 300, 0.10);
  perform t.pass('reserve: released allowance can be reserved again');

  perform public.settle_usage(r1, 'anthropic', 'claude-opus-5-5', 100, 50, 0.02, null, null);
  perform t.check('settle: usage recorded in the reservation''s workspace and the reservation dropped',
    format('exists (select 1 from public.usage_events where workspace_id = %L and model = ''claude-opus-5-5'' and input_tokens = 100 and output_tokens = 50) and not exists (select 1 from public.usage_reservations where id = %L)', ws, r1));
  -- Now: 150 used + 300 held = 450; 550 more fits, 551 does not.
  perform t.raises('reserve: settled usage counts against the limit',
    format('select public.reserve_usage(%L, 551, 0)', ws), '54000', 'limit:tokens');
  perform public.release_usage(public.reserve_usage(ws, 550, 0));
  perform t.pass('reserve: exactly the remaining allowance fits');

  perform t.raises('settle: a task of another workspace is refused',
    format('select public.settle_usage(%L, ''p'', ''m'', 1, 1, 0, %L, null)', r3, t.id('task_a')), '42501');
  perform t.raises('settle: a step of another workspace is refused',
    format('select public.settle_usage(%L, ''p'', ''m'', 1, 1, 0, null, %L)', r3, t.id('step_b')), '42501');
  perform t.check('settle: a refused settle keeps the reservation', format('exists (select 1 from public.usage_reservations where id = %L)', r3));
  perform t.raises('settle: an unknown reservation is refused',
    format('select public.settle_usage(%L, ''p'', ''m'', 1, 1, 0, null, null)', gen_random_uuid()), 'P0002');
  perform t.raises('settle: negative tokens are refused',
    format('select public.settle_usage(%L, ''p'', ''m'', -1, 1, 0, null, null)', r3), '22023');

  -- Expired reservations stop counting, and old ones are cleaned.
  update public.usage_reservations set expires_at = now() - interval '1 minute' where id = r3;
  perform public.release_usage(public.reserve_usage(ws, 850, 0));
  perform t.pass('reserve: an expired reservation no longer counts');
  update public.usage_reservations set expires_at = now() - interval '2 hours' where id = r3;
  perform public.release_usage(public.reserve_usage(ws, 1, 0));
  perform t.check('reserve: long-expired reservations are deleted', format('not exists (select 1 from public.usage_reservations where id = %L)', r3));

  delete from public.usage_reservations where workspace_id = ws;
  select count(*) into n from public.usage_reservations;
  perform t.check('reserve: test reservations cleared', format('%s = 0', n));
end $$;

-- A workspace without a limits row has no allowance.
do $$
declare
  ws uuid;
begin
  insert into public.workspaces (brand_name) values ('No limits') returning id into ws;
  delete from public.workspace_limits where workspace_id = ws;
  perform t.raises('reserve: no limits row means no allowance',
    format('select public.reserve_usage(%L, 1, 0)', ws), '54000', 'limit:tokens');
  delete from public.workspaces where id = ws;
end $$;

-- The workspace the concurrency test (test-rls.sh) uses: 1000 tokens, nothing used.
do $$
declare
  ws uuid;
begin
  insert into public.workspaces (brand_name) values ('Race') returning id into ws;
  update public.workspace_limits set monthly_token_limit = 1000, monthly_cost_limit_usd = 100 where workspace_id = ws;
  insert into t.ids values ('ws_race', ws);
end $$;

-- Rate limits ---------------------------------------------------------------------------------------
do $$
declare
  got boolean[] := '{}';
  i int;
begin
  for i in 1..4 loop
    got := got || public.hit_rate_limit('test', 'k1', 60, 3);
  end loop;
  perform t.check('rate limit: 3 allowed, the 4th refused', format('%L::boolean[] = array[true, true, true, false]', got));
  perform t.check('rate limit: another key has its own count', 'public.hit_rate_limit(''test'', ''k2'', 60, 3)');
  perform t.check('rate limit: another bucket has its own count', 'public.hit_rate_limit(''other'', ''k1'', 60, 3)');
  perform t.check('rate limit: one row per window, counting every hit',
    '(select hits from public.rate_limit_hits where bucket = ''test'' and key = ''k1'') = 4');
  perform t.check('rate limit: max 0 refuses everything', 'not public.hit_rate_limit(''test'', ''k3'', 60, 0)');

  -- A 1-second window opens again after it ends.
  perform pg_sleep(1.0 - (extract(epoch from clock_timestamp()) - floor(extract(epoch from clock_timestamp()))) + 0.02);
  perform t.check('rate limit: first hit in a new 1 s window allowed', 'public.hit_rate_limit(''test'', ''tick'', 1, 1)');
  perform t.check('rate limit: second hit in that window refused', 'not public.hit_rate_limit(''test'', ''tick'', 1, 1)');
  perform pg_sleep(1.05);
  perform t.check('rate limit: allowed again in the next window', 'public.hit_rate_limit(''test'', ''tick'', 1, 1)');

  insert into public.rate_limit_hits (bucket, key, window_start, expires_at, hits)
    values ('test', 'old', now() - interval '2 days', now() - interval '1 day', 9);
  perform public.hit_rate_limit('test', 'k4', 60, 3);
  perform t.check('rate limit: ended windows are cleaned', 'not exists (select 1 from public.rate_limit_hits where key = ''old'')');

  perform t.raises('rate limit: an empty key is refused', 'select public.hit_rate_limit(''test'', '''', 60, 3)', '22023');
  perform t.raises('rate limit: a zero window is refused', 'select public.hit_rate_limit(''test'', ''k'', 0, 3)', '22023');
  perform t.raises('rate limit: an over-long key is refused',
    format('select public.hit_rate_limit(''test'', %L, 60, 3)', repeat('k', 129)), '22023');
end $$;

-- Stale tasks ---------------------------------------------------------------------------------------
do $$
declare
  ws uuid := t.id('ws_c');
  stale uuid;
  fresh uuid;
  queued uuid;
  other uuid;
  step uuid;
  n int;
begin
  insert into public.agent_tasks (workspace_id, service_id, goal, status, updated_at)
    values (ws, 'presence', 'stale', 'running', now() - interval '1 hour') returning id into stale;
  insert into public.agent_steps (task_id, workspace_id, agent, status)
    values (stale, ws, 'presence', 'running') returning id into step;
  insert into public.agent_tasks (workspace_id, service_id, goal, status, updated_at)
    values (ws, 'presence', 'fresh', 'running', now() - interval '5 minutes') returning id into fresh;
  insert into public.agent_tasks (workspace_id, service_id, goal, status, updated_at)
    values (ws, 'presence', 'old queued', 'queued', now() - interval '1 hour') returning id into queued;
  insert into public.agent_tasks (workspace_id, service_id, goal, status, updated_at)
    values (t.id('ws_d'), 'presence', 'other workspace', 'running', now() - interval '1 hour') returning id into other;

  n := public.fail_stale_tasks(ws);
  perform t.check('stale tasks: one running task older than 10 min failed', format('%s = 1', n));
  perform t.check('stale tasks: its running step failed too', format('(select status from public.agent_steps where id = %L) = ''failed''', step));
  perform t.check('stale tasks: the task is failed', format('(select status from public.agent_tasks where id = %L) = ''failed''', stale));
  perform t.check('stale tasks: a recent running task is left running', format('(select status from public.agent_tasks where id = %L) = ''running''', fresh));
  perform t.check('stale tasks: an old queued task is left queued', format('(select status from public.agent_tasks where id = %L) = ''queued''', queued));
  perform t.check('stale tasks: another workspace is untouched', format('(select status from public.agent_tasks where id = %L) = ''running''', other));
  perform t.check('stale tasks: a second call finds nothing', format('public.fail_stale_tasks(%L) = 0', ws));
  perform t.check('stale tasks: a custom age applies', format('public.fail_stale_tasks(%L, interval ''1 minute'') = 1', ws));
  delete from public.agent_tasks where id in (stale, fresh, queued, other);
end $$;

-- Contact messages ----------------------------------------------------------------------------------
do $$
begin
  perform t.allowed('contact: the server stores a message',
    'insert into public.contact_messages (name, email, company, topic, message, lang, ip_hash) values (''Ada'', ''ada@example.test'', null, ''general'', ''Hello'', ''tr'', ''abc123'')');
  perform t.denied('contact: an invalid e-mail is refused',
    'insert into public.contact_messages (name, email, topic, message) values (''Ada'', ''not-an-email'', ''general'', ''Hello'')', array['23514']);
  perform t.denied('contact: an over-long message is refused',
    format('insert into public.contact_messages (name, email, topic, message) values (''Ada'', ''a@b.co'', ''general'', %L)', repeat('m', 5001)), array['23514']);
  perform t.denied('contact: an empty name is refused',
    'insert into public.contact_messages (name, email, topic, message) values ('' '', ''a@b.co'', ''general'', ''Hi'')', array['23514']);
  perform t.denied('contact: an unknown language is refused',
    'insert into public.contact_messages (name, email, topic, message, lang) values (''Ada'', ''a@b.co'', ''general'', ''Hi'', ''de'')', array['23514']);
end $$;
reset role;

-- The browser roles: no access to the new tables or the server's functions ----------------------------
create table t.server_functions (label text primary key, stmt text not null);
insert into t.server_functions values
  ('reserve_usage', format('select public.reserve_usage(%L, 1, 0)', t.id('ws_c'))),
  ('settle_usage', format('select public.settle_usage(%L, ''p'', ''m'', 1, 1, 0, null, null)', gen_random_uuid())),
  ('release_usage', format('select public.release_usage(%L)', gen_random_uuid())),
  ('hit_rate_limit', 'select public.hit_rate_limit(''test'', ''k'', 60, 3)'),
  ('fail_stale_tasks', format('select public.fail_stale_tasks(%L)', t.id('ws_c')));
grant select on t.server_functions to anon, authenticated;

create function t.browser_walls(who text) returns void language plpgsql as $$
declare
  f record;
  tbl text;
begin
  for f in select * from t.server_functions order by label loop
    perform t.raises(format('%s: cannot execute %s', who, f.label), f.stmt, '42501');
  end loop;
  foreach tbl in array array['contact_messages', 'usage_reservations', 'rate_limit_hits'] loop
    perform t.sees(format('%s: cannot read %s', who, tbl), format('select 1 from public.%I', tbl), 0);
    perform t.denied(format('%s: cannot delete from %s', who, tbl), format('delete from public.%I', tbl), array['42501']);
  end loop;
  perform t.denied(format('%s: cannot insert a contact message', who),
    'insert into public.contact_messages (name, email, topic, message) values (''X'', ''x@y.co'', ''general'', ''Hi'')', array['42501']);
  perform t.denied(format('%s: cannot insert a reservation', who),
    format('insert into public.usage_reservations (workspace_id, tokens, cost_usd) values (%L, 0, 0)', t.id('ws_c')), array['42501']);
  perform t.denied(format('%s: cannot insert rate-limit hits', who),
    'insert into public.rate_limit_hits (bucket, key, window_start, expires_at) values (''test'', ''x'', now(), now())', array['42501']);
end;
$$;
grant execute on function t.browser_walls(text) to anon, authenticated;

set role authenticated;
do $$ begin perform t.as_user('user_c'); end $$;
do $$ begin perform t.browser_walls('authenticated (member)'); end $$;
do $$
begin
  perform t.denied('authenticated: cannot write deliverables in own workspace',
    format('insert into public.deliverables (workspace_id, kind, title) values (%L, ''logo'', ''x'')', t.id('ws_c')), array['42501']);
  perform t.sees('authenticated: reads own subscription (members read)',
    format('select 1 from public.subscriptions where workspace_id = %L', t.id('ws_c')), 1);
end $$;
reset role;

set role anon;
do $$ begin perform t.as_user('nobody'); end $$;
do $$ begin perform t.browser_walls('anon'); end $$;
do $$
begin
  perform t.raises('anon: cannot execute import_start_draft',
    format('select public.import_start_draft(%L::jsonb, ''key-anon-00002'')', t.draft()), '42501');
end $$;
reset role;

-- Every public table still has RLS on; every new function is security definer with a fixed
-- search_path, and none of the server's is executable by the browser roles.
do $$
declare
  missing text;
  loose text;
  exposed text;
begin
  select string_agg(c.relname, ', ') into missing
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if missing is not null then
    raise exception 'FAIL: RLS is off on %', missing;
  end if;
  perform t.pass('RLS is enabled on every table in public (with 0003)');

  select string_agg(p.proname, ', ') into loose
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('import_start_draft', 'reserve_usage', 'settle_usage', 'release_usage', 'hit_rate_limit', 'fail_stale_tasks')
    and not (p.prosecdef and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%');
  if loose is not null then
    raise exception 'FAIL: not security definer with a fixed search_path: %', loose;
  end if;
  perform t.pass('0003 functions are security definer with a fixed search_path');

  select string_agg(format('%s/%s', p.proname, r.rolname), ', ') into exposed
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  cross join (values ('anon'), ('authenticated')) r(rolname)
  where n.nspname = 'public'
    and p.proname in ('reserve_usage', 'settle_usage', 'release_usage', 'hit_rate_limit', 'fail_stale_tasks')
    and has_function_privilege(r.rolname, p.oid, 'execute');
  if exposed is not null then
    raise exception 'FAIL: server functions executable by %', exposed;
  end if;
  perform t.pass('server-only functions are not executable by anon or authenticated');
end $$;
