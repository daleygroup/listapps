-- 0008 Contact privacy (D-018, approved by Joseph 2026-12-16).
-- A contact is visible to its owner, to owners/admins of its account or any
-- account above it, to people it is shared with, and to ListApps owner,
-- superadmin and support staff (read only). Plain members no longer see each
-- other's contacts. A contact's phones, relationships, activities, calls and
-- emails follow the contact.

-- ltree operators live in the extensions schema (Supabase keeps them there).
set local search_path = public, extensions;

-- ---------- Shares ----------
create table public.contact_shares (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  contact_id uuid not null references public.contacts(id),
  shared_with_user_id uuid not null references public.users(id),
  shared_by_user_id uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contact_id, shared_with_user_id)
);
create index contact_shares_user_idx on public.contact_shares (shared_with_user_id);
create index contact_shares_account_path_idx on public.contact_shares using gist (account_path);
create trigger contact_shares_account_path before insert or update of account_id on public.contact_shares
  for each row execute function app_private.set_account_path();
create trigger contact_shares_updated_at before update on public.contact_shares
  for each row execute function app_private.set_updated_at();
create trigger contact_shares_audit after insert or delete on public.contact_shares
  for each row execute function app_private.audit_trigger('contact_share', 'account');
alter table public.contact_shares enable row level security;
grant select, insert, delete on public.contact_shares to authenticated;

-- ---------- Helpers ----------
-- Personal access (never staff): owner, an owner/admin at or above the
-- contact's account, or a person it is shared with.
create function app_private.contact_access(p_contact uuid, p_owner uuid, p_account uuid)
returns boolean
language sql stable security definer
set search_path = public, extensions, pg_temp
as $$
  select p_owner = auth.uid()
      or app_private.has_permission(p_account, 'pulse.configure')
      or exists (select 1 from public.contact_shares s
                 where s.contact_id = p_contact and s.shared_with_user_id = auth.uid())
$$;

-- By contact id. p_with_staff adds read access for owner/superadmin/support staff.
create function app_private.can_see_contact(p_contact uuid, p_with_staff boolean default true)
returns boolean
language sql stable security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.contacts c
    where c.id = p_contact
      and (app_private.contact_access(c.id, c.owner_user_id, c.account_id)
           or (p_with_staff and app_private.staff_in(array['owner','superadmin','support'])))
  )
$$;

-- May the signed-in person share or unshare this contact? Owner or above only.
create function app_private.can_share_contact(p_contact uuid) returns boolean
language sql stable security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.contacts c
    where c.id = p_contact
      and (c.owner_user_id = auth.uid() or app_private.has_permission(c.account_id, 'pulse.configure'))
  )
$$;

revoke all on function app_private.contact_access(uuid, uuid, uuid) from public, anon;
revoke all on function app_private.can_see_contact(uuid, boolean) from public, anon;
revoke all on function app_private.can_share_contact(uuid) from public, anon;
grant execute on function app_private.contact_access(uuid, uuid, uuid) to authenticated;
grant execute on function app_private.can_see_contact(uuid, boolean) to authenticated;
grant execute on function app_private.can_share_contact(uuid) to authenticated;

-- ---------- contact_shares policies ----------
create policy contact_shares_select on public.contact_shares for select to authenticated
  using (shared_with_user_id = auth.uid() or app_private.can_see_contact(contact_id));
create policy contact_shares_insert on public.contact_shares for insert to authenticated
  with check (app_private.can_share_contact(contact_id)
              and app_private.can_see_user(shared_with_user_id)
              and account_id = (select c.account_id from public.contacts c where c.id = contact_id));
create policy contact_shares_delete on public.contact_shares for delete to authenticated
  using (app_private.can_share_contact(contact_id));

-- ---------- contacts ----------
drop policy contacts_select on public.contacts;
drop policy contacts_insert on public.contacts;
drop policy contacts_update on public.contacts;
create policy contacts_select on public.contacts for select to authenticated
  using (app_private.contact_access(id, owner_user_id, account_id)
         or app_private.staff_in(array['owner','superadmin','support']));
create policy contacts_insert on public.contacts for insert to authenticated
  with check (app_private.has_permission(account_id, 'pulse.use')
              and (owner_user_id = auth.uid()
                   or app_private.has_permission(account_id, 'pulse.configure')));
create policy contacts_update on public.contacts for update to authenticated
  using (app_private.contact_access(id, owner_user_id, account_id))
  with check (app_private.contact_access(id, owner_user_id, account_id));

-- Only the owner, or an owner/admin above, may hand a contact to someone else.
create function app_private.contacts_guard_owner() returns trigger
language plpgsql set search_path to 'public', 'extensions', 'pg_temp' as $$
begin
  if new.owner_user_id is distinct from old.owner_user_id
     and not app_private.is_privileged()
     and old.owner_user_id is distinct from auth.uid()
     and not app_private.has_permission(old.account_id, 'pulse.configure') then
    raise exception 'Only the owner, or an owner or admin above them, can change who owns a contact.';
  end if;
  return new;
end $$;
create trigger contacts_guard_owner before update of owner_user_id on public.contacts
  for each row execute function app_private.contacts_guard_owner();

-- ---------- Records that belong to a contact ----------
do $$
declare
  t text;
begin
  foreach t in array array['contact_phones','contact_relationships','activities','email_messages','calls'] loop
    execute format('drop policy %I on public.%I', t || '_select', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using (case when contact_id is not null then app_private.can_see_contact(contact_id)
                  else (select app_private.my_account_paths()) @> account_path
                       or app_private.staff_in(array['owner','superadmin','support']) end)$p$,
      t || '_select', t);
    if t <> 'calls' then
      execute format('drop policy %I on public.%I', t || '_insert', t);
      execute format('drop policy %I on public.%I', t || '_update', t);
      execute format($p$create policy %I on public.%I for insert to authenticated
        with check (case when contact_id is not null then app_private.can_see_contact(contact_id, false)
                         else app_private.has_permission(account_id, 'pulse.use') end)$p$,
        t || '_insert', t);
      execute format($p$create policy %I on public.%I for update to authenticated
        using (case when contact_id is not null then app_private.can_see_contact(contact_id, false)
                    else app_private.has_permission(account_id, 'pulse.use') end)
        with check (case when contact_id is not null then app_private.can_see_contact(contact_id, false)
                         else app_private.has_permission(account_id, 'pulse.use') end)$p$,
        t || '_update', t);
    end if;
  end loop;
  foreach t in array array['contact_phones','contact_relationships'] loop
    execute format('drop policy %I on public.%I', t || '_delete', t);
    execute format($p$create policy %I on public.%I for delete to authenticated
      using (app_private.can_see_contact(contact_id, false))$p$, t || '_delete', t);
  end loop;
end $$;

-- Tasks on a deal stay with the deal. A task tied only to a contact follows
-- the contact, and its assignee always sees it.
drop policy tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using (
    ((select app_private.my_account_paths()) @> account_path
      or app_private.staff_in(array['owner','superadmin','support']))
    and (contact_id is null or transaction_id is not null
         or assignee_user_id = auth.uid() or app_private.can_see_contact(contact_id))
  );
