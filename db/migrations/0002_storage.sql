-- Sandy Labs: private file storage for brand files (Supabase Storage).
--
-- Bucket "brand-files" is private: no public URLs, every read goes through RLS (or a
-- signed URL the server makes). Objects live under "<workspace_id>/...", and only that
-- workspace's members may list, read, upload or delete them. public.brand_files is the
-- index of what is stored here.

insert into storage.buckets (id, name, public, file_size_limit)
values ('brand-files', 'brand-files', false, 26214400)   -- 25 MB
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- The workspace an object path belongs to: its first folder, when that is a uuid.
-- Anything else (no folder, not a uuid) gives null, so the policies below simply
-- refuse instead of failing on a cast.
create or replace function public.storage_workspace_id(object_name text) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  first_folder text := (storage.foldername(object_name))[1];
begin
  if first_folder ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return first_folder::uuid;
  end if;
  return null;
end;
$$;

revoke execute on function public.storage_workspace_id(text) from public, anon;
grant execute on function public.storage_workspace_id(text) to authenticated, service_role;

create policy "brand-files: members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'brand-files' and public.is_member(public.storage_workspace_id(name)));

create policy "brand-files: members upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'brand-files' and public.is_member(public.storage_workspace_id(name)));

create policy "brand-files: members delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'brand-files' and public.is_member(public.storage_workspace_id(name)));

-- No update policy: files are replaced by upload + delete, never moved between folders.
