# Proposal 003: Pulse and Trakkt security fixes

**Status:** APPROVED (decision D-015 in `docs/DECISIONS.md`)
**Written:** 2026-12-16 by a background build run
**Scope:** changes to the security rules on the Pulse and Trakkt tables Joseph approved under D-014 (migration `0005_pulse_trakkt_core`, `0006_transaction_document_storage`). No new tables. Nothing is dropped or renamed.

(Number 002 is left for the Milestone 2 listings proposal, if D-013 is approved.)

---

## Part 1: The one-paragraph summary

A background run added automated security tests for the new CRM and deals tables (`lib/db/pulse-trakkt.db.test.ts`). Almost everything holds: another brokerage's contacts and deals are invisible, authority flows down the tree and never up or sideways, members cannot change setup or commissions, contacts and deals can never be deleted, and closed deals lock. The tests found three gaps against the rules in CLAUDE.md. **None of them exposes anything today**: the development database has no ListApps staff accounts and only two active members. They should be closed before a second agent or any ListApps staff account is added.

---

## Part 2: The three gaps, in business terms

### Gap 1 (most important): ListApps sales staff can read customer contacts and deals
- **The rule:** CLAUDE.md section 4: "`sales` must not be able to read customer contacts or listing content." Milestone 1 already follows it (sales staff cannot read agent profiles, audit history, or events).
- **What the new tables do:** every ListApps staff role, including `sales` and `sales_admin`, can read every contact, phone number, email, call recording note, deal, sale price, commission split, and deal document across every customer.
- **Why it matters:** a salesperson could see one office's clients and commission splits while pitching the office down the street. That is the exact data-ownership promise the product is sold on.
- **Fix:** change "any staff member may read" to "owner, superadmin, or support staff may read" on all 29 tables, the same wording Milestone 1 uses. Deal documents in storage follow automatically, because their rule is "you can see the file if you can see the deal".
- **Today's exposure:** none. There are no staff accounts in development.

### Gap 2: imported contacts have no owner, so "your contacts stay yours" cannot be enforced
- **The rule:** CLAUDE.md section 4: every contact has an owner (`owner_user_id`, always set) and an `acquisition_class` (`agent_imported`, `agent_generated`, or `org_generated`). The owner is who keeps the contact if they leave; the class decides whether the office also keeps a copy (D-007).
- **What exists:** the owner column is optional and all 162 contacts imported from Sisu have no owner. There is no `acquisition_class` column.
- **Why it matters:** while The Daley Group is the only user it changes nothing. The moment a second agent uses Pulse, there is no record of whose contacts are whose, so the departure guarantee and the export cannot work.
- **Fix:** add `acquisition_class` (default `agent_imported` for the Sisu import), set an owner on every existing contact, then make both required.
- **Business question for Joseph:** who should own the 162 imported contacts? Recommendation: Joseph, as `agent_imported`, since they came from his own Sisu account. If some belong to specific team agents, the import file's assigned agent can be used instead.

### Gap 3: anyone who can see a deal can delete its documents
- **What exists:** deals themselves can never be deleted, but any member who can see a deal can permanently delete its uploaded files (the database row and the stored file).
- **Why it matters:** a signed purchase agreement could be removed by mistake or on purpose, with no copy kept. Deal files are often the brokerage's compliance record.
- **Fix:** only the person who uploaded a file, or an owner or admin of the account, may delete it; every deletion writes an audit row.
- **Business question for Joseph:** is that the right rule, or should deal documents never be deletable at all (only replaced, with the old version kept)? Recommendation: uploader or admin may delete, with an audit row. "Never deletable" is safer but frustrates agents who upload the wrong file.

---

## Part 3: The change, technically (for the record)

One new reversible migration, `0007_pulse_trakkt_security`, written only after D-015 is APPROVED:

1. For each of the 29 tables in 0005 (D-014 says 31; the migration creates 29): drop and recreate `<table>_select` with `(select app_private.my_account_paths()) @> account_path or app_private.staff_in(array['owner','superadmin','support'])`. Down file restores `is_staff()`.
2. `contacts`: add `acquisition_class text not null default 'agent_imported' check (acquisition_class in ('agent_imported','agent_generated','org_generated'))`; backfill `owner_user_id` per Joseph's answer; then `alter column owner_user_id set not null`. Down file drops the column and the not-null.
3. `transaction_documents_delete` and the storage delete policy: allow only `uploaded_by_user_id = auth.uid()` or `has_permission(account_id, 'trakkt.configure')`; add an audit trigger on `transaction_documents` deletes.
4. In `lib/db/pulse-trakkt.db.test.ts`, turn the `it.fails` sales-staff test into a normal `it`, and add tests for the owner requirement and the document delete rule.

The backfill in step 2 touches real data in development, so it would be applied with Joseph present, like migration 0005.

## Part 4: Plain-English RLS after the change
- **Contacts, deals, tasks, emails, calls, documents:** people in the account or any account above it can read; ListApps owner, superadmin, and support staff can read; ListApps sales staff cannot.
- **Contacts:** always have an owner; never deleted.
- **Deal documents:** readable by anyone who can see the deal; deletable only by the uploader or an owner or admin, and every deletion is logged.
