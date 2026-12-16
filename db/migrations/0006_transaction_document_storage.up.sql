-- Private storage for deal documents (D-014 scope: Trakkt).
-- Files live at <transaction_id>/<random>-<file name>. A person can read,
-- upload or delete a file only if they can see that deal under its own RLS.
-- The bucket is private: files are only reachable through short-lived signed URLs.

-- Local test databases have no Supabase storage schema; skip there.
do $migration$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    return;
  end if;
  execute $sql$
insert into storage.buckets (id, name, public, file_size_limit)
values ('transaction-documents', 'transaction-documents', false, 52428800)
on conflict (id) do nothing;

create policy "deal docs: read if deal visible" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'transaction-documents'
    and exists (
      select 1 from public.transactions t
      where t.id::text = (storage.foldername(name))[1]
    )
  );

create policy "deal docs: upload if deal visible" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'transaction-documents'
    and exists (
      select 1 from public.transactions t
      where t.id::text = (storage.foldername(name))[1]
    )
  );

create policy "deal docs: delete if deal visible" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'transaction-documents'
    and exists (
      select 1 from public.transactions t
      where t.id::text = (storage.foldername(name))[1]
    )
  );
  $sql$;
end
$migration$;
