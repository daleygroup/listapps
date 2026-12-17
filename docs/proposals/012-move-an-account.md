# Proposal 012: Move an account under another one, or make it independent (AD-5, D-AD-1)

**Status:** PENDING. Waiting for Joseph's APPROVED. No migration written yet.
**Written:** 2026-12-16
**Scope:** one migration (a database function that moves an account safely, and one rule change). Nothing is dropped or renamed.

---

## Part 1: The problem (checked on the development database, 2026-12-16)

- The Daley Group is a **team** sitting under **KW Metro South**. Joseph approved making it independent (D-AD-1).
- Every record (contacts, deals, tasks, forms, fields and 37 other kinds) carries a copy of "where its account sits", so the security rules can tell who above it may see it. Today moving an account updates only the account itself; the copies on its records would go stale, and the people above the old spot would keep seeing them.
- The database rule says **a team must sit under a brokerage**. So "an independent team" is not allowed today.
- The Daley Group now has 162 contacts, 140 deals, 138 tasks and nothing below it.

## Part 2: The change, in business terms

1. **A safe "Move" for staff Owner and Superadmin.** On the staff account page, "Sits under" becomes editable. Before saving it shows a preview: what moves (the account and everything below it, with record counts), who will see it after (the new accounts above it), who stops seeing it (the old ones), and the apps and settings that stop or start flowing down.
2. **One step, all or nothing.** The account, every account below it and every record they own are updated together. If anything fails, nothing changes.
3. **Logged and reversible.** The move is written to the log with the old and new spot. Moving it back is the same action.
4. **Teams may stand alone.** A team may sit at the top with nothing above it (an independent team). It can still be placed under a brokerage later.
5. **Then move The Daley Group** to stand alone, as a one-off data step after approval (not in the migration, so no customer is named in code).

## Part 3: Questions for Joseph

1. Approve the safe move and the preview? Recommendation: yes.
2. Allow a team to stand alone with nothing above it? Recommendation: yes. The other way is to change The Daley Group to a brokerage, which it is not.
3. After this, should KW Metro South still see The Daley Group's deals for reporting? Recommendation: no. Independent means only your team sees them. A brokerage can be given read access later through sharing.

## Part 4: Technical detail (written only after approval)

- Migration `0012_move_account`:
  - `app_private.valid_parent`: `'team'` allows `p_parent is null or p_parent = 'brokerage'`.
  - `app_private.move_account(p_account uuid, p_new_parent uuid)`, security definer. It is limited to staff owner/superadmin or the privileged role. It locks the subtree and updates `accounts.parent_account_id` (the existing trigger sets the moved account's path). It then sets `listapps.reparenting = on` to rewrite descendant paths, and rewrites `account_path` on all 41 tables for rows whose path is under the old prefix (`subpath` swap). It writes one `staff.account.moved` audit row with the old and new paths and row counts.
  - Down migration restores `valid_parent` and drops the function (refused if any team still stands alone).
- Service `moveAccount` plus a preview query (counts per table, old and new ancestors). UI on `/staff/accounts/[id]` with a confirm step.
- DB tests: move with descendants, no stale paths left on any table, the old brokerage owner loses visibility, the new one gains it, and non-admin staff are refused.
