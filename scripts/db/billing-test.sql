-- Tests for db/migrations/0006_billing.sql (run by scripts/db/test-rls.sh after bots-test.sql,
-- in the same database: users A/B, their workspaces and the `t` helpers are there). Every check
-- prints "PASS: ..."; the first failure stops psql with a non-zero exit.

\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
reset role;

-- A second brand for A (to try a second trial).
insert into public.workspaces (brand_name, sector, created_by) values ('Alpha Two', 'Retail', t.id('user_a'));
insert into t.ids select 'ws_a2', id from public.workspaces where brand_name = 'Alpha Two';
insert into public.memberships (workspace_id, user_id, role) values (t.id('ws_a2'), t.id('user_a'), 'owner');

set role service_role;

-- The free trial -------------------------------------------------------------------------------
do $$
declare
  s public.bot_subscriptions;
begin
  s := public.start_bot_trial(t.id('user_a'), t.id('ws_a'), 'bots-money', array['invoices', 'collections'], 7);
  if s.status <> 'trialing' or s.trial_ends_at < now() + interval '6 days 23 hours' or s.trial_ends_at > now() + interval '7 days 1 minute' then
    raise exception 'FAIL: trial gave % until %', s.status, s.trial_ends_at;
  end if;
  perform t.pass('trial: 7 days, trialing, no card and no provider');
  insert into t.ids values ('sub_a', s.id);
end $$;

select t.raises('trial: one per person (A, another brand)',
  format('select public.start_bot_trial(%L, %L, ''bots-people'', array[''assistant''], 7)', t.id('user_a'), t.id('ws_a2')), '22023', 'billing: trial used');
select t.raises('trial: B cannot start one in A''s brand',
  format('select public.start_bot_trial(%L, %L, ''bots-people'', array[''assistant''], 7)', t.id('user_b'), t.id('ws_a')), '42501', 'billing: not a member');
select t.raises('trial: an unknown bot is refused',
  format('select public.start_bot_trial(%L, %L, ''bots-people'', array[''miner''], 7)', t.id('user_b'), t.id('ws_b')), '23514');
select t.raises('trial: a length over a month is refused',
  format('select public.start_bot_trial(%L, %L, ''bots-people'', array[''assistant''], 90)', t.id('user_b'), t.id('ws_b')), '22023', 'billing: invalid trial length');

-- The checkout and iyzico's confirmation --------------------------------------------------------
do $$
declare
  co public.billing_checkouts;
  s public.bot_subscriptions;
begin
  co := public.open_billing_checkout(t.id('user_a'), t.id('ws_a'), 'bots-money', array['invoices', 'collections', 'quotes', 'reports'], 'plan-money', 'tok-1', now() + interval '30 minutes');
  insert into t.ids values ('co_a', co.id);
  s := public.record_bot_subscription(co.id, 'sub-ref-1', 'cust-ref-1', 'active', now() + interval '1 month');
  if s.id <> t.id('sub_a') or s.status <> 'active' or s.provider_ref <> 'sub-ref-1' or cardinality(s.bots) <> 4 then
    raise exception 'FAIL: record gave % % % %', s.id, s.status, s.provider_ref, s.bots;
  end if;
  perform t.pass('record: the trial row becomes the paid subscription, with the package''s bots');
  s := public.record_bot_subscription(co.id, 'sub-ref-1', 'cust-ref-1', 'active', now() + interval '1 month');
  perform t.check('record: the same confirmation twice changes nothing',
    format('(select count(*) = 1 from public.bot_subscriptions where workspace_id = %L)', t.id('ws_a')));
  perform t.check('record: the checkout is closed', format('(select status = ''completed'' from public.billing_checkouts where id = %L)', co.id));
end $$;

do $$
declare
  co public.billing_checkouts;
begin
  co := public.open_billing_checkout(t.id('user_a'), t.id('ws_a'), 'bots-people', array['assistant'], 'plan-people', 'tok-2', now() + interval '30 minutes');
  insert into t.ids values ('co_a2', co.id);
end $$;
select t.raises('record: a second paid subscription can''t replace a live one',
  format('select public.record_bot_subscription(%L, ''sub-ref-2'', ''cust-ref-1'', ''active'', null)', t.id('co_a2')), '23505', 'billing: already subscribed');
select t.raises('record: an unknown status is refused',
  format('select public.record_bot_subscription(%L, ''sub-ref-3'', ''x'', ''ACTIVE'', null)', t.id('co_a2')), '22023');
select t.raises('checkout: B cannot open one for A''s brand',
  format('select public.open_billing_checkout(%L, %L, ''bots-money'', array[''invoices''], ''p'', ''tok-3'', now())', t.id('user_b'), t.id('ws_a')), '42501');

-- Sync from iyzico ------------------------------------------------------------------------------
do $$
begin
  if not public.sync_bot_subscription('sub-ref-1', 'past_due', null) then
    raise exception 'FAIL: sync found no row';
  end if;
  perform t.check('sync: a failed charge is past_due, the period end kept',
    format('(select status = ''past_due'' and current_period_end is not null from public.bot_subscriptions where id = %L)', t.id('sub_a')));
  if public.sync_bot_subscription('nobody', 'active', null) then
    raise exception 'FAIL: sync of an unknown reference said true';
  end if;
  perform t.pass('sync: an unknown reference changes nothing');
  perform public.sync_bot_subscription('sub-ref-1', 'canceled', null);
end $$;

-- B, never trialled, subscribes straight away (no live row: a new one) --------------------------
do $$
declare
  co public.billing_checkouts;
  s public.bot_subscriptions;
begin
  co := public.open_billing_checkout(t.id('user_b'), t.id('ws_b'), 'bots-growth', array['products', 'grants', 'reports'], 'plan-growth', 'tok-b', now() + interval '30 minutes');
  s := public.record_bot_subscription(co.id, 'sub-ref-b', 'cust-ref-b', 'pending', null);
  if s.status <> 'pending' or s.trial_ends_at is not null then
    raise exception 'FAIL: direct subscription gave %', s.status;
  end if;
  perform t.pass('record: without a trial a new row is made');
end $$;
select t.raises('record: another brand''s reference is refused',
  format('select public.record_bot_subscription(%L, ''sub-ref-1'', ''x'', ''active'', null)',
    (select id from public.billing_checkouts where token = 'tok-b')), '42501', 'billing: reference belongs to another brand');

-- The trial-ending e-mail (0007) -----------------------------------------------------------------
reset role;
insert into public.workspaces (brand_name, created_by) values ('Reminder Co', t.id('user_a'));
insert into t.ids select 'ws_rem', id from public.workspaces where brand_name = 'Reminder Co';
insert into public.bot_subscriptions (workspace_id, offer, bots, status, trial_ends_at)
  values (t.id('ws_rem'), 'bots-money', array['invoices'], 'trialing', now() + interval '1 day');
insert into t.ids select 'sub_rem', id from public.bot_subscriptions where workspace_id = t.id('ws_rem');
set role service_role;
do $$
begin
  if not public.claim_trial_reminder(t.id('sub_rem')) then raise exception 'FAIL: first claim refused'; end if;
  if public.claim_trial_reminder(t.id('sub_rem')) then raise exception 'FAIL: claimed twice'; end if;
  perform t.pass('trial reminder: claimed once only');
  perform public.release_trial_reminder(t.id('sub_rem'));
  if not public.claim_trial_reminder(t.id('sub_rem')) then raise exception 'FAIL: not claimable after release'; end if;
  perform t.pass('trial reminder: released when the e-mail could not go, claimed again');
  update public.bot_subscriptions set status = 'canceled', trial_reminded_at = null where id = t.id('sub_rem');
  if public.claim_trial_reminder(t.id('sub_rem')) then raise exception 'FAIL: claimed a subscription that is not trialing'; end if;
  perform t.pass('trial reminder: only while trialing');
end $$;
reset role;
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.raises('A cannot claim a trial reminder', format('select public.claim_trial_reminder(%L)', t.id('sub_rem')), '42501');
reset role;

-- What the browser can do ------------------------------------------------------------------------
reset role;
set role authenticated;
do $$ begin perform t.as_user('user_a'); end $$;
select t.sees('A reads A''s subscriptions', format('select 1 from public.bot_subscriptions where workspace_id = %L', t.id('ws_a')), 1);
select t.sees('A reads no checkout', 'select 1 from public.billing_checkouts', 0);
select t.sees('A reads no trial record', 'select 1 from public.billing_trials', 0);
select t.denied('A cannot change a subscription', format('update public.bot_subscriptions set status = ''active'' where id = %L', t.id('sub_a')));
select t.denied('A cannot insert a subscription',
  format('insert into public.bot_subscriptions (workspace_id, offer, bots, status) values (%L, ''bots-money'', array[''invoices''], ''active'')', t.id('ws_a')));
select t.raises('A cannot start a trial directly',
  format('select public.start_bot_trial(%L, %L, ''bots-money'', array[''invoices''], 7)', t.id('user_a'), t.id('ws_a2')), '42501');
select t.raises('A cannot record a subscription', format('select public.record_bot_subscription(%L, ''x'', ''x'', ''active'', null)', t.id('co_a2')), '42501');
select t.raises('A cannot sync a subscription', 'select public.sync_bot_subscription(''sub-ref-1'', ''active'', null)', '42501');
do $$ begin perform t.as_user('user_b'); end $$;
select t.sees('B sees none of A''s subscriptions', format('select 1 from public.bot_subscriptions where workspace_id = %L', t.id('ws_a')), 0);
reset role;
