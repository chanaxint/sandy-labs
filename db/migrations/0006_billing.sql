-- Sandy Labs: subscriptions to the business bots, paid through iyzico (append-only; 0001-0005
-- stay as they are). docs/billing-iyzico.md describes the whole path.
--
--   bot_subscriptions   one brand's subscription to a bot package: a 7-day free trial (no card),
--                       then a paid iyzico subscription. At most one live row per workspace.
--   billing_trials      who has had a free trial: one per person and one per brand, ever.
--   billing_checkouts   an iyzico checkout form we opened (its token), until iyzico's answer.
--
--   start_bot_trial         the server starts a trial (membership checked again here).
--   open_billing_checkout   the server records a checkout form it opened.
--   record_bot_subscription iyzico confirmed a checkout: the brand's live row becomes paid.
--   sync_bot_subscription   iyzico's current state of a subscription, read from its API.
--
-- Prices are not here: they live in the iyzico pricing plans the owner creates. Members read
-- their brand's subscription; nobody writes billing from the browser; every function is for
-- the server (service_role) only. lib/db/types.ts mirrors this.

create table public.bot_subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  offer text not null check (offer ~ '^bots-[a-z]{2,20}$'),
  bots text[] not null check (
    cardinality(bots) between 1 and 8
    and bots <@ array['assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants']::text[]
    and array_position(bots, null) is null
  ),
  -- trialing: the free trial (access until trial_ends_at) · pending: iyzico holds it before the
  -- first charge · active · past_due: a charge failed (iyzico UNPAID) · suspended: iyzico stopped
  -- the merchant · canceled · expired.
  status text not null check (status in ('trialing', 'pending', 'active', 'past_due', 'suspended', 'canceled', 'expired')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  provider text check (provider is null or provider = 'iyzico'),
  provider_ref text unique check (provider_ref is null or char_length(provider_ref) between 1 and 100),
  customer_ref text check (customer_ref is null or char_length(customer_ref) <= 100),
  started_by uuid references auth.users (id) on delete set null,
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'trialing' or trial_ends_at is not null),
  check ((provider is null) = (provider_ref is null))
);

-- One live subscription per brand (an ended one stays as history).
create unique index bot_subscriptions_live on public.bot_subscriptions (workspace_id)
  where status in ('trialing', 'pending', 'active', 'past_due', 'suspended');
create index bot_subscriptions_ws on public.bot_subscriptions (workspace_id, created_at desc);

create trigger bot_subscriptions_updated_at before update on public.bot_subscriptions
  for each row execute function public.set_updated_at();

create table public.billing_trials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  workspace_id uuid not null unique references public.workspaces (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.billing_checkouts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  offer text not null check (offer ~ '^bots-[a-z]{2,20}$'),
  bots text[] not null check (cardinality(bots) between 1 and 8),
  plan_ref text not null check (char_length(plan_ref) between 1 and 100),
  token text not null unique check (char_length(token) between 1 and 200),
  status text not null default 'open' check (status in ('open', 'completed', 'failed')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index billing_checkouts_ws on public.billing_checkouts (workspace_id, created_at desc);

create trigger billing_checkouts_updated_at before update on public.billing_checkouts
  for each row execute function public.set_updated_at();

alter table public.bot_subscriptions enable row level security;
alter table public.billing_trials enable row level security;
alter table public.billing_checkouts enable row level security;
revoke all on public.bot_subscriptions, public.billing_trials, public.billing_checkouts from anon, authenticated;
grant select on public.bot_subscriptions to authenticated;
grant all on public.bot_subscriptions, public.billing_trials, public.billing_checkouts to service_role;

create policy "bot_subscriptions: members read" on public.bot_subscriptions
  for select to authenticated using ((select public.is_member(workspace_id)));
-- billing_trials and billing_checkouts: no policy, the server alone reads them.

-- start_bot_trial ------------------------------------------------------------------------------
-- 22023 'billing: trial used' when the person or the brand had one; 23505 when the brand already
-- has a live subscription.

create or replace function public.start_bot_trial(
  p_user uuid,
  p_workspace uuid,
  p_offer text,
  p_bots text[],
  p_days integer
) returns public.bot_subscriptions
language plpgsql security definer set search_path = '' as $$
declare
  row public.bot_subscriptions;
begin
  if p_user is null or not exists (
    select 1 from public.memberships m where m.workspace_id = p_workspace and m.user_id = p_user
  ) then
    raise exception 'billing: not a member' using errcode = '42501';
  end if;
  if p_days is null or p_days < 1 or p_days > 31 then
    raise exception 'billing: invalid trial length' using errcode = '22023';
  end if;
  if exists (select 1 from public.billing_trials t where t.user_id = p_user or t.workspace_id = p_workspace) then
    raise exception 'billing: trial used' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.bot_subscriptions s
    where s.workspace_id = p_workspace and s.status in ('trialing', 'pending', 'active', 'past_due', 'suspended')
  ) then
    raise exception 'billing: already subscribed' using errcode = '23505';
  end if;

  insert into public.billing_trials (user_id, workspace_id) values (p_user, p_workspace);
  insert into public.bot_subscriptions (workspace_id, offer, bots, status, trial_ends_at, started_by)
  values (p_workspace, p_offer, p_bots, 'trialing', now() + make_interval(days => p_days), p_user)
  returning * into row;
  return row;
end;
$$;

-- open_billing_checkout -------------------------------------------------------------------------

create or replace function public.open_billing_checkout(
  p_user uuid,
  p_workspace uuid,
  p_offer text,
  p_bots text[],
  p_plan_ref text,
  p_token text,
  p_expires_at timestamptz
) returns public.billing_checkouts
language plpgsql security definer set search_path = '' as $$
declare
  row public.billing_checkouts;
begin
  if p_user is null or not exists (
    select 1 from public.memberships m where m.workspace_id = p_workspace and m.user_id = p_user
  ) then
    raise exception 'billing: not a member' using errcode = '42501';
  end if;
  insert into public.billing_checkouts (workspace_id, user_id, offer, bots, plan_ref, token, expires_at)
  values (p_workspace, p_user, p_offer, p_bots, p_plan_ref, p_token, p_expires_at)
  returning * into row;
  return row;
end;
$$;

-- record_bot_subscription -----------------------------------------------------------------------
-- Called once iyzico's own API confirmed the checkout (never on the browser's word). Idempotent:
-- the same checkout twice returns the same row. The brand's live row (a trial, or an older
-- trial) becomes this subscription; with none, a new row is made.

create or replace function public.record_bot_subscription(
  p_checkout uuid,
  p_ref text,
  p_customer_ref text,
  p_status text,
  p_period_end timestamptz
) returns public.bot_subscriptions
language plpgsql security definer set search_path = '' as $$
declare
  co public.billing_checkouts;
  row public.bot_subscriptions;
begin
  if p_status not in ('pending', 'active', 'past_due', 'suspended', 'canceled', 'expired') then
    raise exception 'billing: invalid status' using errcode = '22023';
  end if;
  if p_ref is null or char_length(p_ref) = 0 then
    raise exception 'billing: no subscription reference' using errcode = '22023';
  end if;
  select * into co from public.billing_checkouts where id = p_checkout for update;
  if not found then
    raise exception 'billing: no such checkout' using errcode = 'P0002';
  end if;

  select * into row from public.bot_subscriptions where provider_ref = p_ref;
  if found then
    if row.workspace_id <> co.workspace_id then
      raise exception 'billing: reference belongs to another brand' using errcode = '42501';
    end if;
    update public.billing_checkouts set status = 'completed' where id = co.id and status <> 'completed';
    return row;
  end if;
  if co.status <> 'open' then
    raise exception 'billing: checkout already closed' using errcode = '22023';
  end if;

  select * into row from public.bot_subscriptions
    where workspace_id = co.workspace_id and status in ('trialing', 'pending', 'active', 'past_due', 'suspended')
    for update;
  if found then
    if row.provider_ref is not null then
      -- A paid subscription is already live (even one whose charge failed): the new one can't
      -- silently replace it; it is canceled first.
      raise exception 'billing: already subscribed' using errcode = '23505';
    end if;
    update public.bot_subscriptions set
      offer = co.offer, bots = co.bots, status = p_status, provider = 'iyzico', provider_ref = p_ref,
      customer_ref = p_customer_ref, current_period_end = p_period_end, synced_at = now(),
      started_by = coalesce(started_by, co.user_id)
    where id = row.id
    returning * into row;
  else
    insert into public.bot_subscriptions (workspace_id, offer, bots, status, current_period_end, provider, provider_ref, customer_ref, started_by, synced_at)
    values (co.workspace_id, co.offer, co.bots, p_status, p_period_end, 'iyzico', p_ref, p_customer_ref, co.user_id, now())
    returning * into row;
  end if;
  update public.billing_checkouts set status = 'completed' where id = co.id;
  return row;
end;
$$;

-- sync_bot_subscription -------------------------------------------------------------------------
-- iyzico's state of one subscription (read from its API by the server). Returns false when no
-- row has that reference.

create or replace function public.sync_bot_subscription(
  p_ref text,
  p_status text,
  p_period_end timestamptz
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_status not in ('pending', 'active', 'past_due', 'suspended', 'canceled', 'expired') then
    raise exception 'billing: invalid status' using errcode = '22023';
  end if;
  update public.bot_subscriptions set
    status = p_status,
    current_period_end = coalesce(p_period_end, current_period_end),
    synced_at = now()
  where provider_ref = p_ref;
  return found;
end;
$$;

revoke execute on function public.start_bot_trial(uuid, uuid, text, text[], integer) from public, anon, authenticated;
revoke execute on function public.open_billing_checkout(uuid, uuid, text, text[], text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.record_bot_subscription(uuid, text, text, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.sync_bot_subscription(text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.start_bot_trial(uuid, uuid, text, text[], integer) to service_role;
grant execute on function public.open_billing_checkout(uuid, uuid, text, text[], text, text, timestamptz) to service_role;
grant execute on function public.record_bot_subscription(uuid, text, text, text, timestamptz) to service_role;
grant execute on function public.sync_bot_subscription(text, text, timestamptz) to service_role;
