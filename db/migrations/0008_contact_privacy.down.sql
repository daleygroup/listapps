-- Reverses 0008_contact_privacy: everyone in an account sees its contacts again.
-- Drops contact_shares (the shares are lost; the audit log keeps the record).

-- ltree operators live in the extensions schema (Supabase keeps them there).
set local search_path = public, extensions;

drop policy tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using ((select app_private.my_account_paths()) @> account_path
         or app_private.staff_in(array['owner','superadmin','support']));

do $$
declare
  t text;
begin
  foreach t in array array['contact_phones','contact_relationships','activities','email_messages','calls'] loop
    execute format('drop policy %I on public.%I', t || '_select', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using ((select app_private.my_account_paths()) @> account_path
             or app_private.staff_in(array['owner','superadmin','support']))$p$, t || '_select', t);
    if t <> 'calls' then
      execute format('drop policy %I on public.%I', t || '_insert', t);
      execute format('drop policy %I on public.%I', t || '_update', t);
      execute format($p$create policy %I on public.%I for insert to authenticated
        with check (app_private.has_permission(account_id, 'pulse.use'))$p$, t || '_insert', t);
      execute format($p$create policy %I on public.%I for update to authenticated
        using (app_private.has_permission(account_id, 'pulse.use'))
        with check (app_private.has_permission(account_id, 'pulse.use'))$p$, t || '_update', t);
    end if;
  end loop;
  foreach t in array array['contact_phones','contact_relationships'] loop
    execute format('drop policy %I on public.%I', t || '_delete', t);
    execute format($p$create policy %I on public.%I for delete to authenticated
      using (app_private.has_permission(account_id, 'pulse.use'))$p$, t || '_delete', t);
  end loop;
end $$;

drop trigger contacts_guard_owner on public.contacts;
drop function app_private.contacts_guard_owner();

drop policy contacts_select on public.contacts;
drop policy contacts_insert on public.contacts;
drop policy contacts_update on public.contacts;
create policy contacts_select on public.contacts for select to authenticated
  using ((select app_private.my_account_paths()) @> account_path
         or app_private.staff_in(array['owner','superadmin','support']));
create policy contacts_insert on public.contacts for insert to authenticated
  with check (app_private.has_permission(account_id, 'pulse.use'));
create policy contacts_update on public.contacts for update to authenticated
  using (app_private.has_permission(account_id, 'pulse.use'))
  with check (app_private.has_permission(account_id, 'pulse.use'));

drop table public.contact_shares;
drop function app_private.can_share_contact(uuid);
drop function app_private.can_see_contact(uuid, boolean);
drop function app_private.contact_access(uuid, uuid, uuid);
