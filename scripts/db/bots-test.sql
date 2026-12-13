-- Tests for db/migrations/0004_business_bots.sql (run by scripts/db/test-rls.sh after
-- launch-test.sql, in the same database: users A/B, their workspaces and the `t` helpers are
-- there). Every check prints "PASS: ..."; the first failure stops psql with a non-zero exit.

\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
reset role;

-- The server (service_role) saves A's setup for the collections tracker ---------------------------
set role service_role;

do $$
declare
  saved public.bot_installs;
  ws uuid := t.id('ws_a');
  a uuid := t.id('user_a');
begin
  saved := public.save_bot_install(a, ws, 'collections', '{"name": "Alpha Coffee"}', '{"firma": {"unvan": "Alpha"}}', false, 'tr');
  if saved.status <> 'setup' or saved.revision <> 1 then
    raise exception 'FAIL: first incomplete save gave % rev %', saved.status, saved.revision;
  end if;
  perform t.pass('save: an incomplete setup is saved as setup, revision 1');

  saved := public.save_bot_install(a, ws, 'collections', '{"name": "Alpha Coffee", "iban": "TR33"}', '{"firma": {"unvan": "Alpha"}}', true, 'tr');
  if saved.status <> 'ready' or saved.revision <> 2 then
    raise exception 'FAIL: complete save gave % rev %', saved.status, saved.revision;
  end if;
  perform t.pass('save: a complete setup becomes ready, revision 2, the same row');
  perform t.check('save: one row per workspace and bot', format('(select count(*) from public.bot_installs where workspace_id = %L and bot = ''collections'') = 1', ws));
  insert into t.ids values ('inst_a', saved.id);
end $$;

select t.raises('save: B cannot save into A''s workspace',
  format('select public.save_bot_install(%L, %L, ''quotes'', ''{}'', ''{}'', true, ''en'')', t.id('user_b'), t.id('ws_a')), '42501', 'bots: not a member');
select t.raises('save: an unknown bot is refused',
  format('select public.save_bot_install(%L, %L, ''miner'', ''{}'', ''{}'', true, ''en'')', t.id('user_a'), t.id('ws_a')), '23514');
select t.raises('save: answers must be an object',
  format('select public.save_bot_install(%L, %L, ''quotes'', ''[1]'', ''{}'', true, ''en'')', t.id('user_a'), t.id('ws_a')), '22023', 'bots: invalid answers');

-- The engine's answers ----------------------------------------------------------------------------
do $$
declare
  inst uuid := t.id('inst_a');
  ok boolean;
begin
  ok := public.confirm_bot_engine(inst, 1, 'testing');
  if ok then raise exception 'FAIL: a stale revision was accepted'; end if;
  perform t.check('engine: a stale revision changes nothing', format('(select status from public.bot_installs where id = %L) = ''ready''', inst));

  ok := public.confirm_bot_engine(inst, 2, 'live', 'first run fine');
  if not ok then raise exception 'FAIL: the current revision was refused'; end if;
  perform t.check('engine: the current revision makes it live', format('(select status = ''live'' and engine_revision = 2 from public.bot_installs where id = %L)', inst));

  perform public.save_bot_install(t.id('user_a'), t.id('ws_a'), 'collections', '{"name": "Alpha Coffee", "iban": "TR34"}', '{}', true, 'tr');
  perform t.check('save: a live bot stays live, the new revision waits for the engine',
    format('(select status = ''live'' and revision = 3 and engine_revision = 2 from public.bot_installs where id = %L)', inst));
end $$;

select t.raises('save: a live bot cannot be saved incomplete',
  format('select public.save_bot_install(%L, %L, ''collections'', ''{}'', ''{}'', false, ''en'')', t.id('user_a'), t.id('ws_a')), '22023', 'bots: incomplete');
select t.raises('engine: only testing, live or paused',
  format('select public.confirm_bot_engine(%L, 3, ''ready'')', t.id('inst_a')), '22023');

-- The browser: members read, nobody writes, the functions are the server's ---------------------
reset role;
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.sees('A reads A''s installs', format('select 1 from public.bot_installs where workspace_id = %L', t.id('ws_a')), 1);
select t.denied('A cannot change an install directly', format('update public.bot_installs set status = ''live'' where id = %L', t.id('inst_a')));
select t.denied('A cannot insert an install directly',
  format('insert into public.bot_installs (workspace_id, bot) values (%L, ''quotes'')', t.id('ws_a')));
select t.raises('A cannot call save_bot_install',
  format('select public.save_bot_install(%L, %L, ''quotes'', ''{}'', ''{}'', true, ''en'')', t.id('user_a'), t.id('ws_a')), '42501');
select t.raises('A cannot call confirm_bot_engine', format('select public.confirm_bot_engine(%L, 3, ''live'')', t.id('inst_a')), '42501');

do $$ begin perform t.as_user('user_b'); end $$;
select t.sees('B sees none of A''s installs', format('select 1 from public.bot_installs where workspace_id = %L', t.id('ws_a')), 0);

reset role;
set role anon;
do $$ begin perform t.as_user(null); end $$;
select t.sees('anon sees no installs', 'select 1 from public.bot_installs', 0);
reset role;
