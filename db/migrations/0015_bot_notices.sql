-- E-mails sent once about a brand's bots (owner's brief, December 2026; docs/billing-iyzico.md
-- "Paid by hand"): the month's limit nearly used (kind 'usage80', period 'YYYY-MM') and a plan
-- paid by hand ending in three days (kind 'renewal', period its last day). The hourly sweep
-- claims a notice before sending and releases it when the e-mail could not go, so each goes once.
-- Server only (service role): no policies, nothing for signed-in users.

create table public.bot_notices (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  kind text not null check (kind in ('usage80', 'renewal')),
  period text not null check (char_length(period) between 7 and 10),
  sent_at timestamptz not null default now(),
  primary key (workspace_id, kind, period)
);
alter table public.bot_notices enable row level security;
revoke all on public.bot_notices from public, anon, authenticated;

create function public.claim_bot_notice(p_workspace uuid, p_kind text, p_period text) returns boolean
  language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.bot_notices (workspace_id, kind, period) values (p_workspace, p_kind, p_period)
  on conflict do nothing;
  return found;
end $$;

create function public.release_bot_notice(p_workspace uuid, p_kind text, p_period text) returns void
  language sql security definer set search_path = ''
as $$ delete from public.bot_notices where workspace_id = p_workspace and kind = p_kind and period = p_period $$;

revoke execute on function public.claim_bot_notice(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.release_bot_notice(uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_bot_notice(uuid, text, text) to service_role;
grant execute on function public.release_bot_notice(uuid, text, text) to service_role;
