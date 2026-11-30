-- Row-level security tests for db/migrations (run by scripts/db/test-rls.sh, as a superuser,
-- after scripts/db/supabase-stubs.sql and the migrations). Two users, A and B, each with
-- a workspace; A must not reach anything of B's. Every check prints "PASS: ..."; the first
-- failure raises an exception and psql stops with a non-zero exit.

\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

-- Test helpers (security invoker: they run as whatever role is set) ---------------------------
create schema t;
grant usage on schema t to anon, authenticated, service_role;

create table t.ids (name text primary key, id uuid not null);
grant all on t.ids to anon, authenticated, service_role;

create function t.id(n text) returns uuid language sql stable as $$
  select id from t.ids where name = n;
$$;

create function t.pass(label text) returns void language plpgsql as $$
begin
  raise notice 'PASS: %', label;
end;
$$;

-- The statement must be refused (one of the expected SQLSTATEs) or touch no row.
create function t.denied(label text, stmt text,
  ok_states text[] default array['42501', '23514', '23503', '54000']) returns void
language plpgsql as $$
declare
  n bigint;
begin
  begin
    execute stmt;
    get diagnostics n = row_count;
  exception when others then
    if sqlstate = any (ok_states) then
      raise notice 'PASS: % (refused: %)', label, sqlerrm;
      return;
    end if;
    raise exception 'FAIL: % - unexpected error % %', label, sqlstate, sqlerrm;
  end;
  if n > 0 then
    raise exception 'FAIL: % - statement affected % row(s)', label, n;
  end if;
  raise notice 'PASS: % (0 rows)', label;
end;
$$;

-- The statement must succeed and touch at least one row.
create function t.allowed(label text, stmt text) returns void language plpgsql as $$
declare
  n bigint;
begin
  begin
    execute stmt;
    get diagnostics n = row_count;
  exception when others then
    raise exception 'FAIL: % - refused: % %', label, sqlstate, sqlerrm;
  end;
  if n < 1 then
    raise exception 'FAIL: % - affected no row', label;
  end if;
  raise notice 'PASS: %', label;
end;
$$;

-- The query must return exactly `expected` rows (or be refused, when expected = 0).
create function t.sees(label text, query text, expected bigint) returns void language plpgsql as $$
declare
  n bigint;
begin
  begin
    execute format('select count(*) from (%s) q', query) into n;
  exception when insufficient_privilege then
    if expected = 0 then
      raise notice 'PASS: % (refused: %)', label, sqlerrm;
      return;
    end if;
    raise exception 'FAIL: % - refused: %', label, sqlerrm;
  end;
  if n <> expected then
    raise exception 'FAIL: % - saw % row(s), expected %', label, n, expected;
  end if;
  raise notice 'PASS: % (% rows)', label, n;
end;
$$;

grant execute on all functions in schema t to anon, authenticated, service_role;

-- The tables every workspace owns (all carry workspace_id).
create table t.ws_tables (name text primary key);
insert into t.ws_tables values
  ('workspaces'), ('memberships'), ('workspace_limits'), ('onboarding_submissions'),
  ('subscriptions'), ('brand_memory'), ('brand_files'), ('agent_tasks'), ('agent_steps'),
  ('deliverables'), ('assistant_messages'), ('usage_events');
grant select on t.ws_tables to anon, authenticated, service_role;

-- Users (as Supabase Auth would create them) ---------------------------------------------------
insert into t.ids values
  ('user_a', '00000000-0000-4000-a000-00000000000a'),
  ('user_b', '00000000-0000-4000-a000-00000000000b');
insert into auth.users (id, email, raw_user_meta_data) values
  (t.id('user_a'), 'a@example.test', '{"display_name": "Ada", "locale": "tr"}'),
  (t.id('user_b'), 'b@example.test', null);

do $$
begin
  if (select count(*) from public.profiles) <> 2 then
    raise exception 'FAIL: handle_new_user did not create both profiles';
  end if;
  if (select locale from public.profiles where id = t.id('user_a')) <> 'tr'
     or (select display_name from public.profiles where id = t.id('user_a')) <> 'Ada' then
    raise exception 'FAIL: handle_new_user did not copy the metadata';
  end if;
  perform t.pass('handle_new_user creates a profile per new auth user, with name and locale');
end $$;

-- Each user creates a workspace through create_workspace ----------------------------------------
set role authenticated;

do $$ begin perform set_config('request.jwt.claim.sub', t.id('user_a')::text, false); end $$;
insert into t.ids select 'ws_a', public.create_workspace('Alpha Coffee', false, 'Food');

do $$ begin perform set_config('request.jwt.claim.sub', t.id('user_b')::text, false); end $$;
insert into t.ids select 'ws_b', public.create_workspace(null, true, 'Fashion');

do $$
begin
  perform t.sees('B sees own workspace', 'select 1 from public.workspaces', 1);
  perform t.sees('B is owner of own workspace',
    format('select 1 from public.memberships where workspace_id = %L and user_id = %L and role = ''owner''',
           t.id('ws_b'), t.id('user_b')), 1);
  perform t.sees('B workspace has default limits (200000 tokens, $5, 20/day, 5 open)',
    'select 1 from public.workspace_limits where monthly_token_limit = 200000 and monthly_cost_limit_usd = 5 and daily_task_limit = 20 and max_open_tasks = 5', 1);
  perform t.sees('B workspace created_by = B',
    format('select 1 from public.workspaces where created_by = %L', t.id('user_b')), 1);
end $$;

reset role;

-- The server (service role) fills both workspaces with one row in every table ------------------
set role service_role;
do $$ begin perform set_config('request.jwt.claim.sub', '', false); end $$;

do $$
declare
  w text;
  ws uuid;
  task uuid;
  step uuid;
  mem uuid;
  f uuid;
begin
  foreach w in array array['a', 'b'] loop
    ws := t.id('ws_' || w);
    insert into public.onboarding_submissions (workspace_id, draft_version, choice_kind, choice_id, brief, raw)
      values (ws, 1, 'bundle', 'launch', 'brief ' || w, '{"v": 1}');
    insert into public.subscriptions (workspace_id, plan_id, services)
      values (ws, 'launch', array['presence', 'sites']);
    insert into public.brand_memory (workspace_id, kind, title, body, source)
      values (ws, 'voice', 'Voice ' || w, 'Warm and plain.', 'agent') returning id into mem;
    insert into public.brand_files (workspace_id, storage_path, mime_type, bytes, label)
      values (ws, ws || '/logo.png', 'image/png', 1024, 'Logo') returning id into f;
    insert into public.agent_tasks (workspace_id, service_id, goal)
      values (ws, 'presence', 'Name ideas') returning id into task;
    insert into public.agent_steps (task_id, workspace_id, agent, status, needs_approval)
      values (task, ws, 'coordinator', 'awaiting_approval', true) returning id into step;
    insert into public.deliverables (workspace_id, task_id, kind, title, file_id)
      values (ws, task, 'logo', 'Logo v1', f);
    insert into public.assistant_messages (workspace_id, role, content, task_id)
      values (ws, 'assistant', 'Hello ' || w, task);
    insert into public.usage_events (workspace_id, task_id, step_id, provider, model, input_tokens, output_tokens, cost_usd)
      values (ws, task, step, 'anthropic', 'claude', 100, 50, 0.001);
    insert into storage.objects (bucket_id, name) values ('brand-files', ws || '/logo.png');
    insert into t.ids values ('task_' || w, task), ('step_' || w, step), ('mem_' || w, mem), ('file_' || w, f);
  end loop;
  perform t.pass('service role writes every table in both workspaces (bypasses RLS)');
end $$;

do $$
begin
  perform t.denied('subscriptions.services rejects an unknown service',
    format('insert into public.subscriptions (workspace_id, plan_id, services) values (%L, ''custom'', array[''presence'', ''seo''])', t.id('ws_a')));
  perform t.denied('subscriptions.plan_id rejects an unknown plan',
    format('insert into public.subscriptions (workspace_id, plan_id) values (%L, ''gold'')', t.id('ws_a')));
  perform t.denied('agent_steps cannot point at another workspace''s task (composite FK)',
    format('insert into public.agent_steps (task_id, workspace_id, agent) values (%L, %L, ''sites'')', t.id('task_b'), t.id('ws_a')));
  perform t.denied('brand_files path must start with its own workspace id',
    format('insert into public.brand_files (workspace_id, storage_path) values (%L, %L)', t.id('ws_a'), t.id('ws_b') || '/x.png'));
  perform t.allowed('subscriptions accepts plan_id custom with a set of services',
    format('insert into public.subscriptions (workspace_id, plan_id, services) values (%L, ''custom'', array[''reach'', ''flow''])', t.id('ws_a')));
  perform t.sees('new subscriptions start as pending',
    format('select 1 from public.subscriptions where workspace_id = %L and plan_id = ''custom'' and status = ''pending''', t.id('ws_a')), 1);
end $$;

reset role;

-- User A ------------------------------------------------------------------------------------------
set role authenticated;
do $$ begin perform set_config('request.jwt.claim.sub', t.id('user_a')::text, false); end $$;

-- Reads: only A's workspace, in every table.
do $$
declare
  tbl text;
  id_col text;
begin
  perform t.sees('A: is_member(own workspace)', format('select 1 where public.is_member(%L)', t.id('ws_a')), 1);
  perform t.sees('A: not is_member(B workspace)', format('select 1 where public.is_member(%L)', t.id('ws_b')), 0);
  for tbl in select name from t.ws_tables order by name loop
    id_col := case tbl when 'workspaces' then 'id' else 'workspace_id' end;
    perform t.sees(format('A: reads own rows in %s', tbl),
      format('select 1 from public.%I where %I = %L limit 1', tbl, id_col, t.id('ws_a')), 1);
    perform t.sees(format('A: sees none of B''s rows in %s', tbl),
      format('select 1 from public.%I where %I = %L', tbl, id_col, t.id('ws_b')), 0);
    perform t.sees(format('A: sees nothing outside own workspace in %s', tbl),
      format('select 1 from public.%I where %I <> %L', tbl, id_col, t.id('ws_a')), 0);
  end loop;
  perform t.sees('A: reads own profile', 'select 1 from public.profiles', 1);
  perform t.sees('A: cannot read B''s profile',
    format('select 1 from public.profiles where id = %L', t.id('user_b')), 0);
end $$;

-- Updates and deletes on B's rows: refused or no row touched, in every table.
do $$
declare
  tbl text;
  id_col text;
begin
  for tbl in select name from t.ws_tables order by name loop
    id_col := case tbl when 'workspaces' then 'id' else 'workspace_id' end;
    perform t.denied(format('A: cannot update B''s %s', tbl),
      format('update public.%I set %I = %I where %I = %L', tbl, id_col, id_col, id_col, t.id('ws_b')));
    perform t.denied(format('A: cannot delete B''s %s', tbl),
      format('delete from public.%I where %I = %L', tbl, id_col, t.id('ws_b')));
  end loop;
  -- Column-level paths the browser may use in its own workspace, aimed at B.
  perform t.denied('A: cannot edit B''s brand memory title',
    format('update public.brand_memory set title = ''x'' where workspace_id = %L', t.id('ws_b')));
  perform t.denied('A: cannot delete B''s brand file row',
    format('delete from public.brand_files where id = %L', t.id('file_b')));
  perform t.denied('A: cannot update B''s profile',
    format('update public.profiles set display_name = ''x'' where id = %L', t.id('user_b')));
  perform t.denied('A: cannot delete B''s profile',
    format('delete from public.profiles where id = %L', t.id('user_b')));
end $$;

-- Inserts into B's workspace: refused in every table.
do $$
declare
  ws_b uuid := t.id('ws_b');
  a uuid := t.id('user_a');
begin
  perform t.denied('A: cannot join B''s workspace (membership insert)',
    format('insert into public.memberships (workspace_id, user_id, role) values (%L, %L, ''owner'')', ws_b, a));
  perform t.denied('A: cannot insert onboarding into B',
    format('insert into public.onboarding_submissions (workspace_id, draft_version, raw) values (%L, 1, ''{}'')', ws_b));
  perform t.denied('A: cannot insert brand memory into B',
    format('insert into public.brand_memory (workspace_id, kind, title, body, source, created_by) values (%L, ''note'', ''t'', ''b'', ''customer'', %L)', ws_b, a));
  perform t.denied('A: cannot insert a brand file row into B',
    format('insert into public.brand_files (workspace_id, storage_path, uploaded_by) values (%L, %L, %L)', ws_b, ws_b || '/a.png', a));
  perform t.denied('A: cannot insert a task into B',
    format('insert into public.agent_tasks (workspace_id, service_id, goal, created_by) values (%L, ''sites'', ''g'', %L)', ws_b, a));
  perform t.denied('A: cannot insert a message into B',
    format('insert into public.assistant_messages (workspace_id, role, content, created_by) values (%L, ''user'', ''hi'', %L)', ws_b, a));
  perform t.denied('A: cannot insert a subscription into B',
    format('insert into public.subscriptions (workspace_id, plan_id) values (%L, ''launch'')', ws_b));
  perform t.denied('A: cannot insert a step into B',
    format('insert into public.agent_steps (task_id, workspace_id, agent) values (%L, %L, ''sites'')', t.id('task_b'), ws_b));
  perform t.denied('A: cannot insert a deliverable into B',
    format('insert into public.deliverables (workspace_id, kind, title) values (%L, ''logo'', ''x'')', ws_b));
  perform t.denied('A: cannot insert limits for B',
    format('insert into public.workspace_limits (workspace_id) values (%L)', ws_b));
  perform t.denied('A: cannot insert usage into B',
    format('insert into public.usage_events (workspace_id, provider, model) values (%L, ''p'', ''m'')', ws_b));
  perform t.denied('A: cannot insert a workspace directly',
    'insert into public.workspaces (brand_name) values (''Direct'')');
end $$;

-- A's own workspace: memberships and server-only tables stay read-only.
do $$
declare
  ws_a uuid := t.id('ws_a');
  b uuid := t.id('user_b');
begin
  perform t.denied('A: cannot add B to own workspace (membership insert)',
    format('insert into public.memberships (workspace_id, user_id, role) values (%L, %L, ''member'')', ws_a, b));
  perform t.denied('A: cannot change own membership role',
    format('update public.memberships set role = ''member'' where workspace_id = %L', ws_a));
  perform t.denied('A: cannot delete own membership',
    format('delete from public.memberships where workspace_id = %L', ws_a));
  perform t.denied('A: cannot rename own workspace directly',
    format('update public.workspaces set brand_name = ''X'' where id = %L', ws_a));
  perform t.denied('A: cannot write subscriptions (insert)',
    format('insert into public.subscriptions (workspace_id, plan_id, status) values (%L, ''agency'', ''active'')', ws_a));
  perform t.denied('A: cannot write subscriptions (activate)',
    format('update public.subscriptions set status = ''active'' where workspace_id = %L', ws_a));
  perform t.denied('A: cannot write agent_steps (insert)',
    format('insert into public.agent_steps (task_id, workspace_id, agent) values (%L, %L, ''sites'')', t.id('task_a'), ws_a));
  perform t.denied('A: cannot write agent_steps (approve)',
    format('update public.agent_steps set status = ''approved'' where workspace_id = %L', ws_a));
  perform t.denied('A: cannot write usage_events (insert)',
    format('insert into public.usage_events (workspace_id, provider, model) values (%L, ''p'', ''m'')', ws_a));
  perform t.denied('A: cannot write usage_events (delete)',
    format('delete from public.usage_events where workspace_id = %L', ws_a));
  perform t.denied('A: cannot write workspace_limits (raise)',
    format('update public.workspace_limits set monthly_token_limit = 999999999 where workspace_id = %L', ws_a));
  perform t.denied('A: cannot write deliverables (insert)',
    format('insert into public.deliverables (workspace_id, kind, title) values (%L, ''logo'', ''x'')', ws_a));
  perform t.denied('A: cannot write deliverables (approve)',
    format('update public.deliverables set status = ''approved'' where workspace_id = %L', ws_a));
  perform t.denied('A: cannot change a task''s status',
    format('update public.agent_tasks set status = ''done'' where workspace_id = %L', ws_a));
  perform t.denied('A: cannot delete own onboarding answers',
    format('delete from public.onboarding_submissions where workspace_id = %L', ws_a));
end $$;

-- Brand memory, messages, tasks, files: what the browser may write, and its limits.
do $$
declare
  ws_a uuid := t.id('ws_a');
  a uuid := t.id('user_a');
  b uuid := t.id('user_b');
begin
  perform t.allowed('A: inserts customer brand memory as self',
    format('insert into public.brand_memory (workspace_id, kind, title, body, source, created_by) values (%L, ''profile'', ''About'', ''We roast.'', ''customer'', %L)', ws_a, a));
  perform t.denied('A: cannot insert brand memory with source agent',
    format('insert into public.brand_memory (workspace_id, kind, title, body, source, created_by) values (%L, ''note'', ''t'', ''b'', ''agent'', %L)', ws_a, a));
  perform t.denied('A: cannot insert brand memory with source team',
    format('insert into public.brand_memory (workspace_id, kind, title, body, source, created_by) values (%L, ''note'', ''t'', ''b'', ''team'', %L)', ws_a, a));
  perform t.denied('A: cannot insert brand memory as someone else',
    format('insert into public.brand_memory (workspace_id, kind, title, body, source, created_by) values (%L, ''note'', ''t'', ''b'', ''customer'', %L)', ws_a, b));
  perform t.denied('A: cannot insert brand memory without created_by',
    format('insert into public.brand_memory (workspace_id, kind, title, body) values (%L, ''note'', ''t'', ''b'')', ws_a));
  perform t.denied('A: cannot insert pre-approved brand memory',
    format('insert into public.brand_memory (workspace_id, kind, title, body, source, created_by, approved_by) values (%L, ''note'', ''t'', ''b'', ''customer'', %L, %L)', ws_a, a, a));
  perform t.denied('A: cannot turn own memory into agent memory',
    format('update public.brand_memory set source = ''agent'' where workspace_id = %L', ws_a));
  perform t.denied('A: cannot move memory to another workspace',
    format('update public.brand_memory set workspace_id = %L where workspace_id = %L', t.id('ws_b'), ws_a));
  perform t.denied('A: cannot supersede memory with B''s entry',
    format('update public.brand_memory set superseded_by = %L where id = %L', t.id('mem_b'), t.id('mem_a')));
  perform t.allowed('A: edits own workspace memory',
    format('update public.brand_memory set body = ''Warm, plain, short.'' where id = %L', t.id('mem_a')));
  perform t.allowed('A: approves memory as self',
    format('update public.brand_memory set approved_by = %L where id = %L', a, t.id('mem_a')));
  perform t.sees('approval is stamped by the database',
    format('select 1 from public.brand_memory where id = %L and approved_at is not null', t.id('mem_a')), 1);
  perform t.denied('A: cannot approve memory in B''s name',
    format('update public.brand_memory set approved_by = %L where id = %L', b, t.id('mem_a')));

  perform t.allowed('A: sends own user message',
    format('insert into public.assistant_messages (workspace_id, role, content, created_by) values (%L, ''user'', ''Hi'', %L)', ws_a, a));
  perform t.denied('A: cannot write an assistant message',
    format('insert into public.assistant_messages (workspace_id, role, content, created_by) values (%L, ''assistant'', ''fake'', %L)', ws_a, a));
  perform t.denied('A: cannot write a message as someone else',
    format('insert into public.assistant_messages (workspace_id, role, content, created_by) values (%L, ''user'', ''Hi'', %L)', ws_a, b));
  perform t.denied('A: cannot attach a message to B''s task',
    format('insert into public.assistant_messages (workspace_id, role, content, created_by, task_id) values (%L, ''user'', ''Hi'', %L, %L)', ws_a, a, t.id('task_b')));
  perform t.denied('A: cannot edit messages',
    format('update public.assistant_messages set content = ''x'' where workspace_id = %L', ws_a));

  perform t.allowed('A: asks for a task',
    format('insert into public.agent_tasks (workspace_id, service_id, goal, created_by) values (%L, ''sites'', ''A landing page'', %L)', ws_a, a));
  perform t.denied('A: cannot create a task already done',
    format('insert into public.agent_tasks (workspace_id, service_id, goal, created_by, status) values (%L, ''sites'', ''g'', %L, ''done'')', ws_a, a));
  perform t.denied('A: cannot create a task as someone else',
    format('insert into public.agent_tasks (workspace_id, service_id, goal, created_by) values (%L, ''sites'', ''g'', %L)', ws_a, b));

  perform t.allowed('A: records an onboarding submission (custom choice)',
    format('insert into public.onboarding_submissions (workspace_id, draft_version, choice_kind, raw) values (%L, 1, ''custom'', ''{"services": ["reach"]}'')', ws_a));

  perform t.allowed('A: adds a brand file row under own folder',
    format('insert into public.brand_files (workspace_id, storage_path, uploaded_by) values (%L, %L, %L)', ws_a, ws_a || '/brief.pdf', a));
  perform t.denied('A: cannot add a file row as someone else',
    format('insert into public.brand_files (workspace_id, storage_path, uploaded_by) values (%L, %L, %L)', ws_a, ws_a || '/b.pdf', b));
  perform t.allowed('A: removes own brand file row',
    format('delete from public.brand_files where storage_path = %L', ws_a || '/brief.pdf'));

  perform t.allowed('A: updates own profile',
    format('update public.profiles set display_name = ''Ada L.'' where id = %L', a));
end $$;

-- Pacing: max_open_tasks (5) counts the seeded task and A's new one; three more fit.
do $$
declare
  ws_a uuid := t.id('ws_a');
  a uuid := t.id('user_a');
  i int;
begin
  for i in 1..3 loop
    execute format('insert into public.agent_tasks (workspace_id, service_id, goal, created_by) values (%L, ''flow'', ''g'', %L)', ws_a, a);
  end loop;
  perform t.denied('A: the sixth open task is refused (max_open_tasks)',
    format('insert into public.agent_tasks (workspace_id, service_id, goal, created_by) values (%L, ''flow'', ''g'', %L)', ws_a, a),
    array['54000']);
end $$;

-- Storage: brand-files objects by workspace folder.
do $$
declare
  ws_a uuid := t.id('ws_a');
  ws_b uuid := t.id('ws_b');
begin
  perform t.sees('A: lists own storage objects',
    format('select 1 from storage.objects where bucket_id = ''brand-files'' and name like %L', ws_a || '/%'), 1);
  perform t.sees('A: cannot see any of B''s storage objects',
    format('select 1 from storage.objects where name like %L', ws_b || '/%'), 0);
  perform t.sees('A: sees no storage object outside own folder',
    format('select 1 from storage.objects where name not like %L', ws_a || '/%'), 0);
  perform t.allowed('A: uploads into own folder',
    format('insert into storage.objects (bucket_id, name) values (''brand-files'', %L)', ws_a || '/brand/guide.pdf'));
  perform t.denied('A: cannot upload into B''s folder',
    format('insert into storage.objects (bucket_id, name) values (''brand-files'', %L)', ws_b || '/evil.png'));
  perform t.denied('A: cannot upload with a non-uuid first folder (no cast error)',
    'insert into storage.objects (bucket_id, name) values (''brand-files'', ''not-a-uuid/x.png'')', array['42501']);
  perform t.denied('A: cannot upload at the bucket root',
    'insert into storage.objects (bucket_id, name) values (''brand-files'', ''x.png'')', array['42501']);
  perform t.denied('A: cannot upload into another bucket',
    format('insert into storage.objects (bucket_id, name) values (''other'', %L)', ws_a || '/x.png'), array['42501']);
  perform t.denied('A: cannot delete B''s storage objects',
    format('delete from storage.objects where name like %L', ws_b || '/%'));
  perform t.denied('A: cannot rename B''s object (no update policy)',
    format('update storage.objects set name = %L where name like %L', ws_a || '/stolen.png', ws_b || '/%'));
  perform t.allowed('A: deletes own storage object',
    format('delete from storage.objects where name = %L', ws_a || '/brand/guide.pdf'));
  perform t.sees('A: non-uuid path reads as no workspace',
    'select 1 where public.storage_workspace_id(''abc/def/x.png'') is null', 1);
end $$;

-- create_workspace needs a signed-in user.
do $$ begin perform set_config('request.jwt.claim.sub', '', false); end $$;
do $$
begin
  perform t.denied('authenticated without a user id cannot create a workspace',
    'select public.create_workspace(''X'', false, null)');
  perform t.sees('authenticated without a user id sees no workspace', 'select 1 from public.workspaces', 0);
end $$;

reset role;

-- Anonymous visitors -------------------------------------------------------------------------------
set role anon;
do $$ begin perform set_config('request.jwt.claim.sub', '', false); end $$;

do $$
declare
  tbl text;
begin
  for tbl in select name from t.ws_tables union all select 'profiles' order by 1 loop
    perform t.sees(format('anon: sees nothing in %s', tbl), format('select 1 from public.%I', tbl), 0);
    perform t.denied(format('anon: cannot delete from %s', tbl), format('delete from public.%I', tbl));
  end loop;
  perform t.sees('anon: sees no storage objects', 'select 1 from storage.objects', 0);
  perform t.denied('anon: cannot upload a storage object',
    format('insert into storage.objects (bucket_id, name) values (''brand-files'', %L)', t.id('ws_a') || '/x.png'), array['42501']);
  perform t.denied('anon: cannot call create_workspace', 'select public.create_workspace(''X'', false, null)', array['42501']);
  perform t.denied('anon: cannot call is_member', format('select public.is_member(%L)', t.id('ws_a')), array['42501']);
  perform t.denied('anon: cannot insert a profile',
    format('insert into public.profiles (id) values (%L)', gen_random_uuid()), array['42501']);
end $$;

reset role;

-- User B: the same wall from the other side, spot-checked ---------------------------------------
set role authenticated;
do $$ begin perform set_config('request.jwt.claim.sub', t.id('user_b')::text, false); end $$;
do $$
declare
  tbl text;
  id_col text;
begin
  for tbl in select name from t.ws_tables order by name loop
    id_col := case tbl when 'workspaces' then 'id' else 'workspace_id' end;
    perform t.sees(format('B: sees none of A''s rows in %s', tbl),
      format('select 1 from public.%I where %I = %L', tbl, id_col, t.id('ws_a')), 0);
  end loop;
  perform t.sees('B: cannot see A''s storage objects',
    format('select 1 from storage.objects where name like %L', t.id('ws_a') || '/%'), 0);
end $$;
reset role;

-- Anything left unprotected? Every public table must have RLS on.
do $$
declare
  missing text;
begin
  select string_agg(c.relname, ', ') into missing
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if missing is not null then
    raise exception 'FAIL: RLS is off on %', missing;
  end if;
  perform t.pass('RLS is enabled on every table in public');
end $$;
