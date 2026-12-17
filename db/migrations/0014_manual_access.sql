-- Paid by hand (owner's choice, December 2026: bots sold one to one, paid by bank transfer and
-- invoiced by hand until iyzico is connected; docs/billing-iyzico.md "Paid by hand").
-- The call team's manager opens a brand's bots until a day on /internal/customers:
--
--   bot_access_brands()   every brand with its owner, live subscription and bots set up
--   grant_bot_access      opens chosen bots until a day (a new manual row, or the manual row
--                         updated); a trial ends there; an iyzico subscription is never touched
--   end_bot_access        ends a manual row now
--
-- A manual row is status 'active', provider 'manual', current_period_end the last paid moment;
-- the site treats it as ended once that moment passes (lib/billing/status.ts). Manager only
-- (internal_staff, role manager, active). lib/db/types.ts mirrors this.

alter table public.bot_subscriptions drop constraint bot_subscriptions_provider_check;
alter table public.bot_subscriptions add constraint bot_subscriptions_provider_check
  check (provider is null or provider in ('iyzico', 'manual'));

create function public.is_call_manager() returns boolean
  language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.internal_staff where user_id = auth.uid() and active and role = 'manager') $$;
revoke execute on function public.is_call_manager() from public, anon;
grant execute on function public.is_call_manager() to authenticated;

create function public.bot_access_brands()
  returns table (workspace_id uuid, brand_name text, sector text, created_at timestamptz,
                 owner_email text, status text, provider text, offer text, bots text[],
                 trial_ends_at timestamptz, current_period_end timestamptz, note text,
                 installs text[])
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_call_manager() then
    raise exception 'access: not the manager' using errcode = '42501';
  end if;
  return query
    select w.id, w.brand_name, w.sector, w.created_at,
           (select u.email::text from public.memberships m join auth.users u on u.id = m.user_id
             where m.workspace_id = w.id and m.role = 'owner' order by m.created_at limit 1),
           s.status, s.provider, s.offer, s.bots, s.trial_ends_at, s.current_period_end,
           case when s.provider = 'manual' then s.customer_ref end,
           coalesce((select array_agg(i.bot order by i.bot) from public.bot_installs i where i.workspace_id = w.id), '{}')
      from public.workspaces w
      left join lateral (
        select * from public.bot_subscriptions b where b.workspace_id = w.id
         order by (b.status in ('trialing', 'pending', 'active', 'past_due', 'suspended')) desc, b.created_at desc
         limit 1) s on true
     order by w.created_at desc
     limit 500;
end $$;
revoke execute on function public.bot_access_brands() from public, anon;
grant execute on function public.bot_access_brands() to authenticated;

-- 22023: a bad day or bot list · P0002: no such brand · 55000: the brand pays through iyzico.
create function public.grant_bot_access(p_workspace uuid, p_offer text, p_bots text[], p_until date, p_note text)
  returns public.bot_subscriptions
  language plpgsql security definer set search_path = ''
as $$
declare
  live public.bot_subscriptions;
  done public.bot_subscriptions;
  until_at timestamptz;
begin
  if not public.is_call_manager() then
    raise exception 'access: not the manager' using errcode = '42501';
  end if;
  if p_until is null or p_until < (now() at time zone 'Europe/Istanbul')::date or p_until > (now() at time zone 'Europe/Istanbul')::date + 400 then
    raise exception 'access: bad day' using errcode = '22023';
  end if;
  if p_note is not null and char_length(p_note) > 100 then
    raise exception 'access: note too long' using errcode = '22023';
  end if;
  if not exists (select 1 from public.workspaces where id = p_workspace) then
    raise exception 'access: no such brand' using errcode = 'P0002';
  end if;
  -- The end of that day in Istanbul.
  until_at := ((p_until + 1)::timestamp at time zone 'Europe/Istanbul') - interval '1 second';

  select * into live from public.bot_subscriptions
   where workspace_id = p_workspace and status in ('trialing', 'pending', 'active', 'past_due', 'suspended')
   for update;
  if found and live.provider = 'iyzico' then
    raise exception 'access: paid through iyzico' using errcode = '55000';
  end if;
  if found and live.provider = 'manual' then
    update public.bot_subscriptions
       set offer = p_offer, bots = p_bots, current_period_end = until_at, customer_ref = nullif(btrim(p_note), ''),
           started_by = auth.uid()
     where id = live.id
    returning * into done;
    return done;
  end if;
  if found then
    -- The trial ends here; paid time follows.
    update public.bot_subscriptions set status = 'canceled', current_period_end = now() where id = live.id;
  end if;
  insert into public.bot_subscriptions (workspace_id, offer, bots, status, current_period_end, provider, provider_ref, customer_ref, started_by)
  values (p_workspace, p_offer, p_bots, 'active', until_at, 'manual', 'manual-' || gen_random_uuid(), nullif(btrim(p_note), ''), auth.uid())
  returning * into done;
  return done;
end $$;
revoke execute on function public.grant_bot_access(uuid, text, text[], date, text) from public, anon;
grant execute on function public.grant_bot_access(uuid, text, text[], date, text) to authenticated;

create function public.end_bot_access(p_workspace uuid) returns boolean
  language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_call_manager() then
    raise exception 'access: not the manager' using errcode = '42501';
  end if;
  update public.bot_subscriptions set status = 'canceled', current_period_end = now()
   where workspace_id = p_workspace and provider = 'manual' and status = 'active';
  return found;
end $$;
revoke execute on function public.end_bot_access(uuid) from public, anon;
grant execute on function public.end_bot_access(uuid) to authenticated;
