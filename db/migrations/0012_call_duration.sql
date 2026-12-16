-- How long each call lasted (owner's brief, December 2026; docs/call-list.md "The team"): the
-- caller writes the minutes they talked when saving a call that someone answered (the page
-- suggests it from the time since they pressed "Call"); the numbers add them up per person.
-- lib/db/types.ts mirrors this.

alter table public.call_logs
  add column talk_seconds int check (talk_seconds between 0 and 14400);

drop function public.record_call(text, text, text, text, text, uuid, timestamptz);

create function public.record_call(p_place text, p_outcome text, p_no_reason text default null,
                                   p_next_step text default null, p_notes text default null,
                                   p_closer uuid default null, p_when timestamptz default null,
                                   p_talk_seconds int default null)
  returns text
  language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_role text := public.call_role();
  lead public.call_leads%rowtype;
  closer_stage boolean;
  next_status text;
begin
  if my_role is null then
    raise exception 'calls: not staff' using errcode = '42501';
  end if;
  select * into lead from public.call_leads where place_id = p_place for update;
  if not found then
    raise exception 'calls: unknown place' using errcode = 'P0002';
  end if;
  if not public.can_see_call_place(me, p_place) then
    raise exception 'calls: not yours' using errcode = '42501';
  end if;
  closer_stage := lead.status in ('interested', 'meeting', 'customer', 'lost');

  -- What each role may record.
  if my_role = 'caller' and p_outcome in ('meeting_set', 'customer', 'lost') then
    raise exception 'calls: for closers' using errcode = '42501';
  end if;
  if my_role = 'closer' and p_outcome = 'interested' then
    raise exception 'calls: for callers' using errcode = '42501';
  end if;
  if my_role = 'caller' and closer_stage then
    raise exception 'calls: handed over already' using errcode = '42501';
  end if;
  if p_outcome = 'interested' and not exists (
       select 1 from public.internal_staff s where s.user_id = p_closer and s.active and s.role in ('closer', 'manager')) then
    raise exception 'calls: pick a closer' using errcode = '22023';
  end if;
  -- How long they talked: given by the caller (the page suggests it from its timer); none for
  -- a call nobody answered, and needed for every call where someone did.
  if p_outcome in ('no_answer', 'busy') then
    p_talk_seconds := null;
  elsif p_talk_seconds is null or p_talk_seconds < 0 or p_talk_seconds > 14400 then
    raise exception 'calls: how long did you talk?' using errcode = '22023';
  end if;
  if p_outcome in ('callback', 'meeting_set') and (p_when is null or p_when < now() - interval '1 day' or p_when > now() + interval '1 year') then
    raise exception 'calls: pick a date' using errcode = '22023';
  end if;

  insert into public.call_logs (place_id, outcome, no_reason, next_step, notes, created_by, role, closer_id, callback_at, talk_seconds)
  values (p_place, p_outcome, nullif(btrim(p_no_reason), ''), nullif(btrim(p_next_step), ''),
          nullif(btrim(p_notes), ''), me, my_role,
          case when p_outcome = 'interested' then p_closer end,
          case when p_outcome in ('callback', 'meeting_set') then p_when end,
          p_talk_seconds);

  if lead.status = 'refused' then
    next_status := 'refused';
  else
    next_status := case p_outcome
      when 'do_not_call' then 'refused'
      when 'interested' then 'interested'
      when 'meeting_set' then 'meeting'
      when 'customer' then 'customer'
      when 'lost' then 'lost'
      when 'callback' then case when closer_stage then lead.status else 'callback' end
      when 'no' then case when closer_stage then 'lost' else 'called' end
      else case when closer_stage then lead.status else 'called' end  -- no answer, busy
    end;
  end if;

  update public.call_leads set
    status = next_status,
    last_called_at = now(),
    owner_id = case
      when p_outcome in ('callback', 'interested') and not closer_stage then me
      else owner_id end,
    closer_id = case when p_outcome = 'interested' then p_closer else closer_id end,
    handed_at = case when p_outcome = 'interested' then now() else handed_at end,
    callback_at = case
      when p_outcome in ('callback', 'meeting_set') then p_when
      when next_status in ('called', 'customer', 'lost', 'refused') then null
      else callback_at end
  where place_id = p_place;
  return next_status;
end $$;
revoke execute on function public.record_call(text, text, text, text, text, uuid, timestamptz, int) from public, anon;
grant execute on function public.record_call(text, text, text, text, text, uuid, timestamptz, int) to authenticated;
