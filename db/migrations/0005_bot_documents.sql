-- Sandy Labs: documents handed to a bot (append-only; 0001-0004 stay as they are).
-- The first user is the invoice reader (docs/business-bots-platform.md, "The invoices desk"):
-- the customer uploads invoices in their workspace, the bot engine reads them, the results
-- come back here.
--
--   bot_documents        one uploaded file for one bot: where it is stored (the private
--                        "brand-files" bucket, under "<workspace>/bots/<bot>/"), its
--                        fingerprint (the same file twice is caught), where it stands and,
--                        once read, the engine's result.
--   add_bot_document     the server records an upload (after the membership check, and the
--                        function checks membership again); a file already there comes back
--                        as a duplicate instead of a second row.
--   mark_bot_document    the server records what happened with the engine: queued, reading,
--                        read (with the result) or failed (with a short note).
--
-- Members read their workspace's documents; nobody writes them from the browser. Both
-- functions are for the server (service_role) only. lib/db/types.ts mirrors this.

create table public.bot_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  install_id uuid not null references public.bot_installs (id) on delete cascade,
  bot text not null check (bot in ('assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants')),
  storage_path text not null unique check (char_length(storage_path) <= 300),
  file_name text not null check (char_length(file_name) between 1 and 120),
  mime_type text not null check (char_length(mime_type) <= 100),
  bytes bigint not null check (bytes > 0 and bytes <= 26214400),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  -- waiting: the bot engine isn't connected (or the bot isn't set up) · queued: the engine has
  -- it · reading · read: the result is in · failed: the engine couldn't read it (note says why).
  status text not null default 'waiting' check (status in ('waiting', 'queued', 'reading', 'read', 'failed')),
  result jsonb check (result is null or (jsonb_typeof(result) = 'object' and pg_column_size(result) <= 32768)),
  note text check (note is null or char_length(note) <= 500),
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, bot, sha256),
  -- The file lives in its own workspace's folder.
  check (storage_path like workspace_id::text || '/bots/' || bot || '/%')
);

create index bot_documents_workspace on public.bot_documents (workspace_id, bot, created_at desc);

create trigger bot_documents_updated_at before update on public.bot_documents
  for each row execute function public.set_updated_at();

alter table public.bot_documents enable row level security;
revoke all on public.bot_documents from anon, authenticated;
grant select on public.bot_documents to authenticated;
grant all on public.bot_documents to service_role;

create policy "bot_documents: members read" on public.bot_documents
  for select to authenticated using ((select public.is_member(workspace_id)));

-- add_bot_document -------------------------------------------------------------------------------
-- Returns the row and whether it was already there (the same file, by its fingerprint).

create or replace function public.add_bot_document(
  p_user uuid,
  p_workspace uuid,
  p_bot text,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_bytes bigint,
  p_sha256 text,
  out document public.bot_documents,
  out duplicate boolean
)
language plpgsql security definer set search_path = '' as $$
declare
  inst uuid;
begin
  if p_user is null or not exists (
    select 1 from public.memberships m where m.workspace_id = p_workspace and m.user_id = p_user
  ) then
    raise exception 'bots: not a member' using errcode = '42501';
  end if;
  select id into inst from public.bot_installs where workspace_id = p_workspace and bot = p_bot;
  if inst is null then
    raise exception 'bots: not set up' using errcode = '22023';
  end if;

  select * into document from public.bot_documents
    where workspace_id = p_workspace and bot = p_bot and sha256 = p_sha256;
  if found then
    duplicate := true;
    return;
  end if;

  insert into public.bot_documents (workspace_id, install_id, bot, storage_path, file_name, mime_type, bytes, sha256, uploaded_by)
  values (p_workspace, inst, p_bot, p_storage_path, p_file_name, p_mime_type, p_bytes, p_sha256, p_user)
  on conflict (workspace_id, bot, sha256) do nothing
  returning * into document;
  if document.id is null then
    -- Sent twice at the same moment: the other one won.
    select * into document from public.bot_documents
      where workspace_id = p_workspace and bot = p_bot and sha256 = p_sha256;
    duplicate := true;
    return;
  end if;
  duplicate := false;
end;
$$;

-- mark_bot_document -------------------------------------------------------------------------------
-- A read document keeps its result; a later "failed" or "reading" for it is ignored (false).

create or replace function public.mark_bot_document(
  p_document uuid,
  p_status text,
  p_result jsonb default null,
  p_note text default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  current public.bot_documents;
begin
  if p_status not in ('waiting', 'queued', 'reading', 'read', 'failed') then
    raise exception 'bots: invalid document status' using errcode = '22023';
  end if;
  if p_status = 'read' and (p_result is null or jsonb_typeof(p_result) <> 'object') then
    raise exception 'bots: a read document needs its result' using errcode = '22023';
  end if;
  select * into current from public.bot_documents where id = p_document for update;
  if not found then
    raise exception 'bots: no such document' using errcode = 'P0002';
  end if;
  if current.status = 'read' then
    return false;
  end if;
  update public.bot_documents set
    status = p_status,
    result = case when p_status = 'read' then p_result else null end,
    note = left(p_note, 500)
  where id = p_document;
  return true;
end;
$$;

revoke execute on function public.add_bot_document(uuid, uuid, text, text, text, text, bigint, text) from public, anon, authenticated;
revoke execute on function public.mark_bot_document(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.add_bot_document(uuid, uuid, text, text, text, text, bigint, text) to service_role;
grant execute on function public.mark_bot_document(uuid, text, jsonb, text) to service_role;
