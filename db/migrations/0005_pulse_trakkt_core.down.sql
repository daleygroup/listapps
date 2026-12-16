-- Reverses 0005_pulse_trakkt_core: drops every Pulse and Trakkt table, the
-- lock guard function, and the permission rows it added. Run only against
-- development; it deletes the imported Sisu data.

drop table if exists public.activities cascade;
drop table if exists public.calls cascade;
drop table if exists public.business_phone_numbers cascade;
drop table if exists public.email_messages cascade;
drop table if exists public.commission_lines cascade;
drop table if exists public.commission_templates cascade;
drop table if exists public.transaction_documents cascade;
drop table if exists public.tasks cascade;
drop table if exists public.transaction_watchers cascade;
drop table if exists public.transaction_vendors cascade;
drop table if exists public.transaction_contacts cascade;
drop table if exists public.transaction_tag_links cascade;
drop table if exists public.transactions cascade;
drop table if exists public.task_templates cascade;
drop table if exists public.task_lists cascade;
drop table if exists public.document_types cascade;
drop table if exists public.document_folders cascade;
drop table if exists public.email_templates cascade;
drop table if exists public.vendors cascade;
drop table if exists public.form_fields cascade;
drop table if exists public.forms cascade;
drop table if exists public.custom_fields cascade;
drop table if exists public.transaction_tags cascade;
drop table if exists public.pipeline_stages cascade;
drop table if exists public.contact_relationships cascade;
drop table if exists public.contact_phones cascade;
drop table if exists public.contacts cascade;
drop table if exists public.lost_reasons cascade;
drop table if exists public.lead_sources cascade;

drop function if exists app_private.transactions_guard_lock();

delete from public.role_permissions
where permission in ('pulse.use', 'pulse.configure', 'trakkt.use', 'trakkt.configure', 'trakkt.commissions');
