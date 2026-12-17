-- Reverses 0007_pulse_trakkt_security. Owners set by the backfill stay set
-- (the column simply becomes optional again).

-- ltree operators live in the extensions schema (Supabase keeps them there).
set local search_path = public, extensions;

do $migration$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    return;
  end if;
  execute $sql$
drop policy "deal docs: delete by uploader or admin" on storage.objects;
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

drop trigger transaction_documents_audit_delete on public.transaction_documents;
drop function app_private.transaction_documents_audit_delete();
drop policy transaction_documents_delete on public.transaction_documents;
create policy transaction_documents_delete on public.transaction_documents
  for delete to authenticated
  using (app_private.has_permission(account_id, 'trakkt.use'));

alter table public.contacts alter column owner_user_id drop not null;
drop trigger contacts_default_owner on public.contacts;
drop function app_private.contacts_default_owner();
alter table public.contacts drop column acquisition_class;

do $$
declare
  t text;
begin
  foreach t in array array[
    'lead_sources','lost_reasons','pipeline_stages','transaction_tags','custom_fields',
    'forms','form_fields','email_templates','document_folders','document_types','task_lists','task_templates',
    'commission_templates','business_phone_numbers',
    'contacts','contact_phones','contact_relationships','activities','calls','email_messages',
    'transactions','transaction_tag_links','transaction_contacts','transaction_vendors',
    'transaction_watchers','tasks','transaction_documents','vendors','commission_lines'] loop
    execute format('drop policy %I on public.%I', t || '_select', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using ((select app_private.my_account_paths()) @> account_path or app_private.is_staff())$p$,
      t || '_select', t);
  end loop;
end $$;
