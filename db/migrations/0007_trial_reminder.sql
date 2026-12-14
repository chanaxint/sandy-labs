-- The trial-ending e-mail (lib/data/trialReminders.ts, sent by the daily sweep): once per
-- subscription, claimed atomically before sending so two sweeps can never both send it, and
-- released again if the e-mail could not go (the next sweep tries again).
-- lib/db/types.ts mirrors this.

alter table public.bot_subscriptions add column trial_reminded_at timestamptz;

create or replace function public.claim_trial_reminder(p_subscription uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.bot_subscriptions set trial_reminded_at = now()
    where id = p_subscription and status = 'trialing' and trial_reminded_at is null;
  return found;
end $$;

create or replace function public.release_trial_reminder(p_subscription uuid)
returns void
language sql security definer set search_path = '' as $$
  update public.bot_subscriptions set trial_reminded_at = null where id = p_subscription;
$$;

revoke execute on function public.claim_trial_reminder(uuid) from public, anon, authenticated;
revoke execute on function public.release_trial_reminder(uuid) from public, anon, authenticated;
grant execute on function public.claim_trial_reminder(uuid) to service_role;
grant execute on function public.release_trial_reminder(uuid) to service_role;
