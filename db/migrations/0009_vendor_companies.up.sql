-- 0009 Vendor companies (offices), their people, loan officer teams and
-- role sets by vendor type (D-021, approved by Joseph 2026-12-16).
-- A company row is one office (Reli Pelham, not "Reli"): address, office
-- phone and fax live here and show on every person who works there.
-- People stay in public.vendors and gain a company, their own lines, a role,
-- an "add automatically with this office" flag, and a works-with link (a loan
-- assistant or processor points at their loan officer).
-- Roles are ordinary editable rows per account. The starting sets below are
-- seed data only; every account can add, rename, reorder or archive them.

set local search_path = public, extensions;

-- ---------- Offices ----------
create table public.vendor_companies (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  kind text, -- the customer's own words: Lender, Title, Home inspector...
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  postal_code text,
  office_phone text,
  fax text,
  website text,
  notes text,
  archived boolean not null default false,
  external_ids jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

-- ---------- Role sets ----------
create table public.vendor_roles (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  vendor_kind text not null,
  name text not null,
  sort_order integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, vendor_kind, name)
);

do $$
declare
  t text;
  write_perm text;
begin
  foreach t in array array['vendor_companies','vendor_roles'] loop
    -- Offices are written like vendors (anyone who uses Trakkt); role sets
    -- are setup, like custom fields (owners and admins).
    write_perm := case when t = 'vendor_roles' then 'trakkt.configure' else 'trakkt.use' end;
    execute format('create trigger %I before insert or update of account_id on public.%I
                    for each row execute function app_private.set_account_path()', t || '_account_path', t);
    execute format('create trigger %I before update on public.%I
                    for each row execute function app_private.set_updated_at()', t || '_updated_at', t);
    execute format('create index %I on public.%I using gist (account_path)', t || '_account_path_idx', t);
    execute format('create index %I on public.%I (account_id)', t || '_account_id_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using ((select app_private.my_account_paths()) @> account_path
             or app_private.staff_in(array['owner','superadmin','support']))$p$, t || '_select', t);
    execute format($p$create policy %I on public.%I for insert to authenticated
      with check (app_private.has_permission(account_id, %L))$p$, t || '_insert', t, write_perm);
    execute format($p$create policy %I on public.%I for update to authenticated
      using (app_private.has_permission(account_id, %L))
      with check (app_private.has_permission(account_id, %L))$p$, t || '_update', t, write_perm, write_perm);
    -- Nothing is deleted: offices and roles are archived.
    execute format('create trigger %I before delete on public.%I
                    for each row execute function app_private.prevent_delete()', t || '_no_delete', t);
  end loop;
end $$;

create trigger vendor_companies_audit after insert or update on public.vendor_companies
  for each row execute function app_private.audit_trigger('vendor_company', 'account',
    'name', 'kind', 'office_phone', 'fax', 'archived');

-- ---------- People ----------
alter table public.vendors
  add column company_id uuid references public.vendor_companies(id),
  add column title text,
  add column direct_phone text,
  add column mobile_phone text,
  add column fax text,
  add column auto_add_to_deal boolean not null default false,
  add column works_with_id uuid references public.vendors(id);
create index vendors_company_idx on public.vendors (company_id);
create index vendors_works_with_idx on public.vendors (works_with_id);

-- A person's office and their works-with person must be in the same account,
-- and nobody works with themselves.
create function app_private.vendors_check_links() returns trigger
language plpgsql set search_path to 'public', 'extensions', 'pg_temp' as $$
begin
  if new.company_id is not null and not exists (
    select 1 from public.vendor_companies c
    where c.id = new.company_id and c.account_id = new.account_id) then
    raise exception 'That office belongs to another account.' using errcode = '23514';
  end if;
  if new.works_with_id is not null then
    if new.works_with_id = new.id then
      raise exception 'A person cannot work with themselves.' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.vendors v
      where v.id = new.works_with_id and v.account_id = new.account_id) then
      raise exception 'That person belongs to another account.' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger vendors_check_links before insert or update of company_id, works_with_id, account_id
  on public.vendors for each row execute function app_private.vendors_check_links();

-- ---------- On a deal ----------
alter table public.transaction_vendors
  add column company_id uuid references public.vendor_companies(id);
create index tv_company_idx on public.transaction_vendors (company_id);

-- ---------- Starting role sets for existing customer accounts ----------
insert into public.vendor_roles (account_id, account_path, vendor_kind, name, sort_order)
select a.id, ''::ltree, r.kind, r.name, r.ord  -- path set by trigger
from public.accounts a
cross join (values
  ('Lender', 'Loan officer', 1), ('Lender', 'Loan assistant', 2), ('Lender', 'Loan processor', 3),
  ('Lender', 'Underwriter', 4), ('Lender', 'Closer', 5),
  ('Title', 'Closing attorney', 1), ('Title', 'Closing coordinator', 2), ('Title', 'Pre-closer', 3),
  ('Title', 'Title processor', 4), ('Title', 'Escrow officer', 5),
  ('Home inspector', 'Representative', 1), ('Home inspector', 'Scheduler', 2),
  ('Home inspector', 'Customer service', 3), ('Home inspector', 'Office line', 4),
  ('Termite', 'Representative', 1), ('Termite', 'Scheduler', 2), ('Termite', 'Office line', 3),
  ('Home warranty', 'Representative', 1), ('Home warranty', 'Customer service', 2),
  ('Insurance', 'Agent', 1), ('Insurance', 'Customer service', 2),
  ('Appraiser', 'Appraiser', 1), ('Appraiser', 'Scheduler', 2),
  ('Survey', 'Surveyor', 1), ('Survey', 'Scheduler', 2),
  ('Photographer', 'Photographer', 1), ('Photographer', 'Scheduler', 2),
  ('Builder', 'Sales representative', 1), ('Builder', 'Construction manager', 2),
  ('Contractor', 'Representative', 1), ('Contractor', 'Scheduler', 2), ('Contractor', 'Coordinator', 3)
) as r(kind, name, ord)
where a.account_type in ('brokerage', 'team', 'individual');
