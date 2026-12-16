-- The call team's leaderboard (owner's brief, December 2026; docs/call-list.md "The team"):
-- every member sees everyone's numbers since a day (Istanbul time), most calls first. Counts
-- only; the calls themselves stay visible by role (0011). lib/db/types.ts mirrors this.

create function public.call_leaderboard(p_from date)
  returns table (user_id uuid, display_name text, role text, calls int, reached int,
                 interested int, meetings int, won int, talk_seconds int)
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_internal_staff() then
    raise exception 'calls: not staff' using errcode = '42501';
  end if;
  if p_from is null or p_from < current_date - 400 then
    raise exception 'calls: bad day' using errcode = '22023';
  end if;
  return query
    select s.user_id,
           coalesce(s.display_name, split_part(u.email::text, '@', 1)),
           s.role,
           count(g.id)::int,
           (count(g.id) filter (where g.outcome not in ('no_answer', 'busy')))::int,
           (count(g.id) filter (where g.outcome = 'interested'))::int,
           (count(g.id) filter (where g.outcome = 'meeting_set'))::int,
           (count(g.id) filter (where g.outcome = 'customer'))::int,
           coalesce(sum(g.talk_seconds), 0)::int
      from public.internal_staff s
      join auth.users u on u.id = s.user_id
      left join public.call_logs g
        on g.created_by = s.user_id
       and g.called_at >= (p_from::timestamp at time zone 'Europe/Istanbul')
     where s.active
     group by s.user_id, s.display_name, u.email, s.role
     order by count(g.id) desc, coalesce(sum(g.talk_seconds), 0) desc, 2;
end $$;
revoke execute on function public.call_leaderboard(date) from public, anon;
grant execute on function public.call_leaderboard(date) to authenticated;
