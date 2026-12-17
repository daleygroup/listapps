-- 0007 Pulse and Trakkt security fixes (D-015, approved by Joseph 2026-12-16).
-- Gap 1: ListApps sales staff may no longer read customer CRM or deal data.
-- Gap 2: every contact has an owner and an acquisition class.
-- Gap 3: deal documents can be deleted only by the uploader or an account
--        owner/admin (trakkt.configure), and every deletion is logged.

-- ltree operators live in the extensions schema (Supabase keeps them there).
set local search_path = public, extensions;

-- ---------- Gap 1 ----------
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
      using ((select app_private.my_account_paths()) @> account_path
             or app_private.staff_in(array['owner','superadmin','support']))$p$,
      t || '_select', t);
  end loop;
end $$;

-- ---------- Gap 2 ----------
alter table public.contacts
  add column acquisition_class text not null default 'agent_imported'
  check (acquisition_class in ('agent_imported','agent_generated','org_generated'));

-- Contacts with no owner go to the earliest active owner of their account,
-- else its earliest active member. No person is named here.
update public.contacts c
set owner_user_id = (
  select m.user_id from public.account_memberships m
  where m.account_id = c.account_id and m.status = 'active'
  order by (m.role = 'owner') desc, m.joined_at nulls last, m.created_at
  limit 1)
where c.owner_user_id is null;

-- A contact created by a signed-in person is theirs unless stated otherwise.
create function app_private.contacts_default_owner() returns trigger
language plpgsql set search_path to 'public', 'extensions', 'pg_temp' as $$
begin
  if new.owner_user_id is null then
    new.owner_user_id := auth.uid();
  end if;
  return new;
end $$;
create trigger contacts_default_owner before insert on public.contacts
  for each row execute function app_private.contacts_default_owner();

alter table public.contacts alter column owner_user_id set not null;

-- ---------- Gap 3 ----------
drop policy transaction_documents_delete on public.transaction_documents;
create policy transaction_documents_delete on public.transaction_documents
  for delete to authenticated
  using (uploaded_by_user_id = auth.uid()
         or app_private.has_permission(account_id, 'trakkt.configure'));

create function app_private.transaction_documents_audit_delete() returns trigger
language plpgsql security definer set search_path to 'public', 'extensions', 'pg_temp' as $$
begin
  perform app_private.write_audit(old.account_id, 'transaction_document.deleted',
    'transaction_documents', old.id, to_jsonb(old), null);
  return old;
end $$;
revoke all on function app_private.transaction_documents_audit_delete() from public, anon, authenticated;
create trigger transaction_documents_audit_delete after delete on public.transaction_documents
  for each row execute function app_private.transaction_documents_audit_delete();

do $migration$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    return;
  end if;
  execute $sql$
drop policy "deal docs: delete if deal visible" on storage.objects;
create policy "deal docs: delete by uploader or admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'transaction-documents'
    and (
      owner_id = auth.uid()::text
      or exists (
        select 1 from public.transactions t
        where t.id::text = (storage.foldername(name))[1]
          and app_private.has_permission(t.account_id, 'trakkt.configure')
      )
    )
  );
  $sql$;
end
$migration$;
