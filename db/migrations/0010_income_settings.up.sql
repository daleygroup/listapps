-- 0010 Income settings for the pending income report (D-022, approved by
-- Joseph 2026-12-16). One row per account: the default buyer-side percent
-- used when a buyer deal has no buyer agent percent of its own, and which of
-- the account's own custom fields hold the listing percent and the buyer
-- agent percent. No customer is named here; rows are data.

set local search_path = public, extensions;

create table public.income_settings (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique references public.accounts(id),
  account_path ltree not null,
  default_buyer_percent numeric(7,4) check (default_buyer_percent is null or (default_buyer_percent >= 0 and default_buyer_percent <= 100)),
  listing_percent_field text,
  buyer_percent_field text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger income_settings_account_path before insert or update of account_id on public.income_settings
  for each row execute function app_private.set_account_path();
create trigger income_settings_updated_at before update on public.income_settings
  for each row execute function app_private.set_updated_at();
create trigger income_settings_no_delete before delete on public.income_settings
  for each row execute function app_private.prevent_delete();
create trigger income_settings_audit after insert or update on public.income_settings
  for each row execute function app_private.audit_trigger('income_settings', 'account',
    'default_buyer_percent', 'listing_percent_field', 'buyer_percent_field');
create index income_settings_account_path_idx on public.income_settings using gist (account_path);

alter table public.income_settings enable row level security;
create policy income_settings_select on public.income_settings for select to authenticated
  using ((select app_private.my_account_paths()) @> account_path
         or app_private.staff_in(array['owner','superadmin','support']));
create policy income_settings_insert on public.income_settings for insert to authenticated
  with check (app_private.has_permission(account_id, 'trakkt.configure'));
create policy income_settings_update on public.income_settings for update to authenticated
  using (app_private.has_permission(account_id, 'trakkt.configure'))
  with check (app_private.has_permission(account_id, 'trakkt.configure'));
