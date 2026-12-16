-- ListApps: Pulse (CRM) and Trakkt (transactions) core tables.
-- Every tenant table follows the existing pattern: account_id + account_path
-- (set by app_private.set_account_path), updated_at trigger, RLS by account path.

set local search_path = public, extensions;

-- ---------- Permissions ----------
insert into public.role_permissions (account_type, role, permission)
select t, r, p
from unnest(array['individual','team','brokerage','organization','corporate']) t,
     unnest(array['owner','admin','member']) r,
     unnest(array['pulse.use','trakkt.use']) p
where not (t = 'individual' and r <> 'owner')
on conflict do nothing;

insert into public.role_permissions (account_type, role, permission)
select t, r, p
from unnest(array['individual','team','brokerage','organization','corporate']) t,
     unnest(array['owner','admin']) r,
     unnest(array['pulse.configure','trakkt.configure','trakkt.commissions']) p
where not (t = 'individual' and r <> 'owner')
on conflict do nothing;

-- ---------- Shared setup lists ----------
create table public.lead_sources (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  group_name text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.lost_reasons (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

-- ---------- Pulse: contacts ----------
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  owner_user_id uuid references public.users(id),
  first_name text,
  last_name text,
  email citext,
  company text,
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  postal_code text,
  birthday date,
  lead_source_id uuid references public.lead_sources(id),
  stage text not null default 'lead',
  tags text[] not null default '{}',
  notes text,
  custom jsonb not null default '{}',
  status text not null default 'active' check (status in ('active','archived')),
  external_ids jsonb not null default '{}', -- {"fub": "...", "sisu": "..."}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contact_phones (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  label text not null default 'mobile',
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contact_id, phone_e164)
);

create table public.contact_relationships (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  related_contact_id uuid not null references public.contacts(id) on delete cascade,
  relationship text not null, -- spouse, partner, co-buyer, family
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (contact_id <> related_contact_id)
);

-- ---------- Trakkt setup ----------
create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  sort_order int not null default 0,
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  applies_to text not null default 'all' check (applies_to in ('all','buyer','seller')),
  is_terminal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.transaction_tags (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.custom_fields (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  field_key text not null check (field_key ~ '^[a-z][a-z0-9_]*$'),
  label text not null,
  field_type text not null check (field_type in
    ('text','long_text','number','currency','percent','date','datetime','time','yes_no','select','multi_select','user','vendor','contact')),
  options jsonb not null default '[]',
  tooltip text,
  max_length int,
  client_visible boolean not null default false,
  applies_to text not null default 'transaction' check (applies_to in ('transaction','contact')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, field_key)
);

create table public.forms (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  description text,
  sort_order int not null default 0,
  is_default boolean not null default false,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.form_fields (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  form_id uuid not null references public.forms(id) on delete cascade,
  custom_field_id uuid references public.custom_fields(id) on delete cascade,
  standard_field text, -- a built-in transactions column, e.g. 'price'
  sort_order int not null default 0,
  required boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((custom_field_id is null) <> (standard_field is null))
);

create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  category text not null, -- title, lender, inspector, termite, photographer...
  company_name text,
  contact_name text,
  email citext,
  phone text,
  address text,
  notes text,
  archived boolean not null default false,
  external_ids jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  subject text,
  body_html text,
  body_text text,
  category text,
  archived boolean not null default false,
  external_ids jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.document_folders (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  client_visible boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.document_types (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  category text not null,
  name text not null,
  client_type text not null default 'all' check (client_type in ('all','buyer','seller')),
  required boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, category, name)
);

create table public.task_lists (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  description text,
  applies_to text not null default 'all' check (applies_to in ('all','buyer','seller')),
  trigger_type text check (trigger_type in ('stage','status','field','manual')),
  trigger_value text, -- stage name, status, or custom field key
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.task_templates (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  task_list_id uuid references public.task_lists(id) on delete set null,
  name text not null,
  description text,
  task_type text not null default 'task',
  due_offset_days int, -- negative = before the anchor date
  due_anchor text, -- 'created', or a date field key such as 'under_contract_date'
  applies_to text not null default 'all' check (applies_to in ('all','buyer','seller')),
  assign_role text, -- 'tc', 'agent', 'isa'
  autocomplete_document_type_id uuid references public.document_types(id) on delete set null,
  email_template_id uuid references public.email_templates(id) on delete set null,
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Trakkt: transactions ----------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  agent_user_id uuid references public.users(id),
  tc_user_id uuid references public.users(id),
  isa_user_id uuid references public.users(id),
  side text not null check (side in ('buyer','seller','dual','referral','rental')),
  status text not null default 'pipeline' check (status in
    ('pipeline','appointment_met','signed','live_listing','pending','closed','expired','lost')),
  stage_id uuid references public.pipeline_stages(id),
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  postal_code text,
  county text,
  mls_id text,
  list_price numeric(14,2),
  sale_price numeric(14,2),
  gci numeric(14,2),
  commission_rate numeric(7,4),
  lead_source_id uuid references public.lead_sources(id),
  lead_date date,
  appointment_date date,
  signed_date date,
  live_date date,
  under_contract_date date,
  forecast_close_date date,
  closed_date date,
  lost_date date,
  lost_reason_id uuid references public.lost_reasons(id),
  custom jsonb not null default '{}', -- values keyed by custom_fields.field_key
  locked_at timestamptz,
  external_ids jsonb not null default '{}', -- {"sisu": "...", "fub_url": "...", "dotloop": "..."}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transaction_tag_links (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  tag_id uuid not null references public.transaction_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (transaction_id, tag_id)
);

create table public.transaction_contacts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  contact_id uuid not null references public.contacts(id),
  role text not null, -- client, co_client, co_op_agent, co_op_tc, lender, attorney...
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (transaction_id, contact_id, role)
);

create table public.transaction_vendors (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id),
  role text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (transaction_id, vendor_id, role)
);

create table public.transaction_watchers (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  user_id uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (transaction_id, user_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid references public.transactions(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete cascade,
  task_template_id uuid references public.task_templates(id) on delete set null,
  name text not null,
  description text,
  status text not null default 'to_do' check (status in ('to_do','waiting','done','not_needed')),
  due_on date,
  assignee_user_id uuid references public.users(id),
  completed_at timestamptz,
  completed_by_user_id uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transaction_documents (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  folder_id uuid references public.document_folders(id),
  document_type_id uuid references public.document_types(id),
  file_name text not null,
  storage_path text not null,
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  uploaded_by_user_id uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.commission_templates (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  name text not null,
  lines jsonb not null default '[]', -- [{payee_kind, label, percent, amount, basis}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, name)
);

create table public.commission_lines (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  payee_kind text not null check (payee_kind in ('agent','team','brokerage','royalty','referral','tc','other')),
  payee_user_id uuid references public.users(id),
  payee_name text,
  percent numeric(7,4),
  amount numeric(14,2),
  paid_on date,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Communication (both apps) ----------
create table public.email_messages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  transaction_id uuid references public.transactions(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  email_template_id uuid references public.email_templates(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  to_addresses text[] not null default '{}',
  cc_addresses text[] not null default '{}',
  subject text,
  body_html text,
  status text not null default 'draft' check (status in ('draft','queued','sent','failed','canceled')),
  scheduled_for timestamptz,
  sent_at timestamptz,
  sent_by_user_id uuid references public.users(id),
  provider_message_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.business_phone_numbers (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  phone_e164 text not null unique check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  label text,
  provider text not null default 'twilio',
  provider_sid text,
  ring_user_ids uuid[] not null default '{}', -- inbound calls ring these people
  record_calls boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  business_phone_number_id uuid references public.business_phone_numbers(id),
  provider_call_sid text unique,
  direction text not null check (direction in ('inbound','outbound')),
  from_e164 text,
  to_e164 text,
  contact_id uuid references public.contacts(id) on delete set null,
  transaction_id uuid references public.transactions(id) on delete set null,
  user_id uuid references public.users(id), -- who answered or placed it
  status text,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds int,
  recording_storage_path text,
  transcript text,
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id),
  account_path ltree not null,
  contact_id uuid references public.contacts(id) on delete cascade,
  transaction_id uuid references public.transactions(id) on delete cascade,
  user_id uuid references public.users(id),
  kind text not null check (kind in ('note','call','text','email','meeting','showing','stage_change','status_change','task','system')),
  body text,
  call_id uuid references public.calls(id) on delete set null,
  email_message_id uuid references public.email_messages(id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (contact_id is not null or transaction_id is not null)
);

-- ---------- Triggers, RLS, indexes for every new table ----------
do $$
declare
  t text;
  app text;
  cfg_tables text[] := array['lead_sources','lost_reasons','pipeline_stages','transaction_tags','custom_fields',
    'forms','form_fields','email_templates','document_folders','document_types','task_lists','task_templates',
    'commission_templates','business_phone_numbers'];
  pulse_tables text[] := array['contacts','contact_phones','contact_relationships','activities','calls','email_messages'];
  trakkt_tables text[] := array['transactions','transaction_tag_links','transaction_contacts','transaction_vendors',
    'transaction_watchers','tasks','transaction_documents','vendors','commission_lines'];
  no_delete text[] := array['contacts','transactions','calls','activities','email_messages'];
  use_perm text;
  write_perm text;
begin
  foreach t in array cfg_tables || pulse_tables || trakkt_tables loop
    execute format('create trigger %I before insert or update of account_id on public.%I
                    for each row execute function app_private.set_account_path()', t || '_account_path', t);
    execute format('create trigger %I before update on public.%I
                    for each row execute function app_private.set_updated_at()', t || '_updated_at', t);
    execute format('create index %I on public.%I using gist (account_path)', t || '_account_path_idx', t);
    execute format('create index %I on public.%I (account_id)', t || '_account_id_idx', t);
    execute format('alter table public.%I enable row level security', t);

    use_perm := case when t = any(pulse_tables) then 'pulse.use' else 'trakkt.use' end;
    write_perm := case
      when t = 'commission_lines' then 'trakkt.commissions'
      when t = any(cfg_tables) and t in ('lead_sources') then 'pulse.configure'
      when t = any(cfg_tables) then 'trakkt.configure'
      else use_perm end;

    -- Anyone in the account (or above it) can read.
    execute format($p$create policy %I on public.%I for select to authenticated
      using ((select app_private.my_account_paths()) @> account_path or app_private.is_staff())$p$,
      t || '_select', t);
    execute format($p$create policy %I on public.%I for insert to authenticated
      with check (app_private.has_permission(account_id, %L))$p$, t || '_insert', t, write_perm);
    execute format($p$create policy %I on public.%I for update to authenticated
      using (app_private.has_permission(account_id, %L))
      with check (app_private.has_permission(account_id, %L))$p$, t || '_update', t, write_perm, write_perm);

    if t = any(no_delete) then
      execute format('create trigger %I before delete on public.%I
                      for each row execute function app_private.prevent_delete()', t || '_no_delete', t);
    else
      execute format($p$create policy %I on public.%I for delete to authenticated
        using (app_private.has_permission(account_id, %L))$p$, t || '_delete', t, write_perm);
    end if;
  end loop;
end $$;

-- Calls are written by the phone webhook (service role) only.
drop policy calls_insert on public.calls;
drop policy calls_update on public.calls;

-- Audit trail for the records that matter most.
create trigger transactions_audit after insert or update on public.transactions
  for each row execute function app_private.audit_trigger('transaction', 'account',
    'status', 'stage_id', 'sale_price', 'gci', 'agent_user_id', 'tc_user_id', 'closed_date', 'locked_at');
create trigger contacts_audit after insert or update on public.contacts
  for each row execute function app_private.audit_trigger('contact', 'account',
    'owner_user_id', 'email', 'status', 'stage');

-- Locked (closed) transactions can only change through privileged code.
create function app_private.transactions_guard_lock() returns trigger
language plpgsql set search_path to 'public', 'extensions', 'pg_temp' as $$
begin
  if old.locked_at is not null and not app_private.is_privileged()
     and not app_private.has_permission(old.account_id, 'trakkt.configure') then
    raise exception 'This transaction is locked after closing; ask an admin to unlock it'
      using errcode = 'insufficient_privilege';
  end if;
  if new.status = 'closed' and old.status is distinct from 'closed' and new.locked_at is null then
    new.locked_at := now();
  end if;
  return new;
end $$;
create trigger transactions_lock before update on public.transactions
  for each row execute function app_private.transactions_guard_lock();

-- Foreign-key and lookup indexes.
create index contacts_owner_idx on public.contacts (owner_user_id);
create index contacts_email_idx on public.contacts (account_id, email);
create index contacts_lead_source_idx on public.contacts (lead_source_id);
create index contacts_name_idx on public.contacts (account_id, lower(last_name), lower(first_name));
create index contact_phones_lookup_idx on public.contact_phones (phone_e164);
create index contact_phones_contact_idx on public.contact_phones (contact_id);
create index contact_rel_contact_idx on public.contact_relationships (contact_id);
create index contact_rel_related_idx on public.contact_relationships (related_contact_id);
create index form_fields_form_idx on public.form_fields (form_id, sort_order);
create index form_fields_field_idx on public.form_fields (custom_field_id);
create index task_templates_list_idx on public.task_templates (task_list_id);
create index task_templates_doc_idx on public.task_templates (autocomplete_document_type_id);
create index task_templates_email_idx on public.task_templates (email_template_id);
create index transactions_agent_idx on public.transactions (agent_user_id);
create index transactions_tc_idx on public.transactions (tc_user_id);
create index transactions_isa_idx on public.transactions (isa_user_id);
create index transactions_stage_idx on public.transactions (stage_id);
create index transactions_status_idx on public.transactions (account_id, status);
create index transactions_close_idx on public.transactions (account_id, forecast_close_date);
create index transactions_lead_source_idx on public.transactions (lead_source_id);
create index transactions_lost_reason_idx on public.transactions (lost_reason_id);
create index ttl_tag_idx on public.transaction_tag_links (tag_id);
create index tc_contact_idx on public.transaction_contacts (contact_id);
create index tv_vendor_idx on public.transaction_vendors (vendor_id);
create index tw_user_idx on public.transaction_watchers (user_id);
create index tasks_transaction_idx on public.tasks (transaction_id);
create index tasks_contact_idx on public.tasks (contact_id);
create index tasks_template_idx on public.tasks (task_template_id);
create index tasks_open_idx on public.tasks (assignee_user_id, due_on) where status in ('to_do','waiting');
create index tasks_completed_by_idx on public.tasks (completed_by_user_id);
create index tdocs_transaction_idx on public.transaction_documents (transaction_id);
create index tdocs_folder_idx on public.transaction_documents (folder_id);
create index tdocs_type_idx on public.transaction_documents (document_type_id);
create index tdocs_uploader_idx on public.transaction_documents (uploaded_by_user_id);
create index commission_lines_tx_idx on public.commission_lines (transaction_id);
create index commission_lines_payee_idx on public.commission_lines (payee_user_id);
create index email_messages_tx_idx on public.email_messages (transaction_id);
create index email_messages_contact_idx on public.email_messages (contact_id);
create index email_messages_template_idx on public.email_messages (email_template_id);
create index email_messages_task_idx on public.email_messages (task_id);
create index email_messages_sender_idx on public.email_messages (sent_by_user_id);
create index email_messages_queue_idx on public.email_messages (scheduled_for) where status = 'queued';
create index calls_number_idx on public.calls (business_phone_number_id);
create index calls_contact_idx on public.calls (contact_id);
create index calls_tx_idx on public.calls (transaction_id);
create index calls_user_idx on public.calls (user_id);
create index activities_contact_idx on public.activities (contact_id, occurred_at desc);
create index activities_tx_idx on public.activities (transaction_id, occurred_at desc);
create index activities_user_idx on public.activities (user_id);
create index activities_call_idx on public.activities (call_id);
create index activities_email_idx on public.activities (email_message_id);
