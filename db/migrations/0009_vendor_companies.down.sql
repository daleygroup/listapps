-- Reverses 0009. Drops the offices, role sets and the new vendor columns.
drop trigger if exists vendors_check_links on public.vendors;
drop function if exists app_private.vendors_check_links();
alter table public.transaction_vendors drop column if exists company_id;
alter table public.vendors
  drop column if exists works_with_id,
  drop column if exists auto_add_to_deal,
  drop column if exists fax,
  drop column if exists mobile_phone,
  drop column if exists direct_phone,
  drop column if exists title,
  drop column if exists company_id;
drop table if exists public.vendor_roles;
drop table if exists public.vendor_companies;
