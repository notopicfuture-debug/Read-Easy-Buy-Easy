-- Read Easy Buy Easy: private storage for unpublished/private creator content.
-- Public media and paid-content buckets remain unchanged.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-content',
  'private-content',
  false,
  5368709120,
  array[
    'image/jpeg','image/png','image/webp','image/avif',
    'application/pdf',
    'video/mp4','video/webm','video/quicktime','video/x-m4v','video/ogg'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists private_content_owner_select on storage.objects;
create policy private_content_owner_select
on storage.objects
for select
to authenticated
using (
  bucket_id = 'private-content'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists private_content_owner_insert on storage.objects;
create policy private_content_owner_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'private-content'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists private_content_owner_update on storage.objects;
create policy private_content_owner_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'private-content'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'private-content'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists private_content_owner_delete on storage.objects;
create policy private_content_owner_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'private-content'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

commit;
