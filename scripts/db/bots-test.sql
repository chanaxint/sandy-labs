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

-- 0005: documents handed to a bot ------------------------------------------------------------------
set role service_role;

select t.raises('document: refused before the bot is set up',
  format('select public.add_bot_document(%L, %L, ''invoices'', %L, ''a.pdf'', ''application/pdf'', 10, %L)',
    t.id('user_a'), t.id('ws_a'), t.id('ws_a') || '/bots/invoices/x-a.pdf', repeat('a', 64)), '22023', 'bots: not set up');

do $$
declare
  ws uuid := t.id('ws_a');
  a uuid := t.id('user_a');
  r record;
begin
  perform public.save_bot_install(a, ws, 'invoices', '{"name": "Alpha Coffee"}', '{}', true, 'tr');
  select * into r from public.add_bot_document(a, ws, 'invoices', ws || '/bots/invoices/1-a.pdf', 'a.pdf', 'application/pdf', 1200, repeat('b', 64));
  if r.duplicate or (r.document).status <> 'waiting' then
    raise exception 'FAIL: first upload gave duplicate=% status=%', r.duplicate, (r.document).status;
  end if;
  insert into t.ids values ('doc_a', (r.document).id);
  perform t.pass('document: an upload is recorded, waiting for the engine');

  select * into r from public.add_bot_document(a, ws, 'invoices', ws || '/bots/invoices/2-a.pdf', 'a-copy.pdf', 'application/pdf', 1200, repeat('b', 64));
  if not r.duplicate or (r.document).id <> t.id('doc_a') then
    raise exception 'FAIL: the same file again was not caught';
  end if;
  perform t.pass('document: the same file again comes back as a duplicate, no second row');
end $$;

select t.raises('document: B cannot add to A''s workspace',
  format('select public.add_bot_document(%L, %L, ''invoices'', %L, ''b.pdf'', ''application/pdf'', 10, %L)',
    t.id('user_b'), t.id('ws_a'), t.id('ws_a') || '/bots/invoices/3-b.pdf', repeat('c', 64)), '42501', 'bots: not a member');
select t.raises('document: the file must sit in its own workspace''s folder',
  format('select public.add_bot_document(%L, %L, ''invoices'', %L, ''b.pdf'', ''application/pdf'', 10, %L)',
    t.id('user_a'), t.id('ws_a'), t.id('ws_b') || '/bots/invoices/4-b.pdf', repeat('d', 64)), '23514');
select t.raises('document: read needs a result',
  format('select public.mark_bot_document(%L, ''read'')', t.id('doc_a')), '22023');

do $$
declare
  doc uuid := t.id('doc_a');
begin
  perform public.mark_bot_document(doc, 'queued');
  perform public.mark_bot_document(doc, 'read', '{"total": 1180, "vat": 180}');
  perform t.check('document: read with its result', format('(select status = ''read'' and (result->>''total'')::int = 1180 from public.bot_documents where id = %L)', doc));
  if public.mark_bot_document(doc, 'failed', null, 'late') then
    raise exception 'FAIL: a late failure overwrote a read document';
  end if;
  perform t.check('document: a late failure leaves the result', format('(select status = ''read'' from public.bot_documents where id = %L)', doc));
end $$;

reset role;
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.sees('A reads A''s documents', format('select 1 from public.bot_documents where workspace_id = %L', t.id('ws_a')), 1);
select t.denied('A cannot change a document directly', format('update public.bot_documents set status = ''read'' where id = %L', t.id('doc_a')));
select t.raises('A cannot call add_bot_document',
  format('select public.add_bot_document(%L, %L, ''invoices'', ''x'', ''x'', ''x'', 1, %L)', t.id('user_a'), t.id('ws_a'), repeat('e', 64)), '42501');
select t.raises('A cannot call mark_bot_document', format('select public.mark_bot_document(%L, ''read'', ''{}'')', t.id('doc_a')), '42501');
do $$ begin perform t.as_user('user_b'); end $$;
select t.sees('B sees none of A''s documents', format('select 1 from public.bot_documents where workspace_id = %L', t.id('ws_a')), 0);
reset role;

-- The brand bots (0008): installed and fed a brief like the file bots; a big result fits.
reset role;
do $$
declare
  ws uuid := t.id('ws_a');
  a uuid := t.id('user_a');
  r record;
  b text;
begin
  foreach b in array array['website', 'emails', 'content', 'creatives'] loop
    perform public.save_bot_install(a, ws, b, '{"name": "Alpha Coffee"}', '{"marka": "Alpha"}', true, 'tr');
  end loop;
  perform t.check('brand bots: the four are installed', format('(select count(*) from public.bot_installs where workspace_id = %L and bot in (''website'', ''emails'', ''content'', ''creatives'')) = 4', ws));
  select * into r from public.add_bot_document(a, ws, 'website', ws || '/bots/website/1-brief.txt', 'brief.txt', 'text/plain', 40, repeat('e', 64));
  perform public.mark_bot_document((r.document).id, 'queued');
  perform public.mark_bot_document((r.document).id, 'read', jsonb_build_object('output', jsonb_build_object('title', 'Site', 'page', repeat('<p>x</p>', 60000))));
  perform t.check('brand bots: a 480 kB result is kept', format('(select status = ''read'' from public.bot_documents where id = %L)', (r.document).id));
end $$;
-- The order suggestion bot (0010): a thirteenth bot; its documents are the order desk's data files.
do $$
declare
  ws uuid := t.id('ws_a');
  a uuid := t.id('user_a');
  r record;
begin
  perform public.save_bot_install(a, ws, 'orders', '{"name": "Alpha Coffee"}', '{"tedarik_suresi_gun": 30}', true, 'tr');
  select * into r from public.add_bot_document(a, ws, 'orders', ws || '/bots/orders/1-data.json', 'siparis-verisi.json', 'application/json', 5000, repeat('f', 64));
  perform public.mark_bot_document((r.document).id, 'queued');
  perform public.mark_bot_document((r.document).id, 'read', jsonb_build_object('summary', 'Sipariş önerisi', 'orders', jsonb_build_object('rows', '[]'::jsonb)));
  perform t.check('orders: installed, its data file read', format('(select status = ''read'' from public.bot_documents where id = %L)', (r.document).id));
end $$;
select t.raises('brand bots: an unknown bot is refused',
  format('select public.save_bot_install(%L, %L, ''astrology'', ''{}'', ''{}'', true, ''en'')', t.id('user_a'), t.id('ws_a')), '23514');
