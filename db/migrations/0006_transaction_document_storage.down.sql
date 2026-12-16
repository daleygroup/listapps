-- Local test databases have no Supabase storage schema; skip there.
do $migration$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    return;
  end if;
  drop policy if exists "deal docs: read if deal visible" on storage.objects;
  drop policy if exists "deal docs: upload if deal visible" on storage.objects;
  drop policy if exists "deal docs: delete if deal visible" on storage.objects;
  -- The bucket is kept if it still holds files; empty it first to remove it.
  delete from storage.buckets where id = 'transaction-documents'
    and not exists (
      select 1 from storage.objects where bucket_id = 'transaction-documents'
    );
end
$migration$;
