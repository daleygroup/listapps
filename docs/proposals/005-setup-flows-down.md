# Proposal 005: A brokerage's setup flows down to its teams and agents

**Status:** PENDING Joseph's approval (decision D-020 in `docs/DECISIONS.md`)
**Written:** 2026-12-16
**Scope:** read rules only, on the Trakkt and Pulse setup tables. No new tables, no new columns, nothing dropped or renamed, no customer data changed.

(Number 004 is left for the app-switcher fix mentioned in the AI Brain design handoff.)

---

## Part 1: The problem, in business terms

- **Your rule (2026-12-16):** everything is customizable the Sisu way, and custom fields belong to whoever sets them up: a user, a team or a brokerage.
- **What happens today:** setup made at a level is visible to that level and the levels **above** it, never **below** it.
  - If KW Metro South built a "Brokerage Compliance" form with required fields, The Daley Group and its agents would never see it.
  - A brokerage could not give every team one standard set of stages, lead sources, task lists or document types.
- **Consequence:** a brokerage cannot roll out a standard setup. Every team has to rebuild it by hand, and the brokerage loses consistent compliance data. That defeats the brokerage sale.
- **Today's exposure:** none. The Daley Group is the only account with setup, and all of it is at the team level.

## Part 2: The fix

Setup made at a level is also **visible, read-only, to every team and agent under it**.

- **Who can see it:** the brokerage, every team under it, every agent on those teams, and ListApps owner, superadmin and support staff (as today).
- **Who can change it:** unchanged. Only an owner or admin at that level or above can edit or archive it. A team admin cannot edit the brokerage's fields. (Dry run: a team owner tried to edit a brokerage field and changed 0 rows.)
- **Teams still build their own:** a team adds its own fields, forms and lists on top of the brokerage's. An agent sees both, labeled by where each came from.
- **Other brokerages see nothing:** a brokerage's setup never crosses to another brokerage. (Dry run: an agent at Test Brokerage Two saw 0 of KW Metro South's fields and 0 of The Daley Group's.)

### Tables it applies to (setup only)
- Deal forms and fields: `custom_fields`, `forms`, `form_fields`
- Lists: `pipeline_stages`, `lead_sources`, `lost_reasons`, `transaction_tags`, `document_types`, `document_folders`
- Tasks and templates: `task_lists`, `task_templates`, `email_templates`

### Not included, on purpose
- **Customer data** (contacts, deals, documents, tasks, notes, commissions on a deal): stays exactly as today. Nothing a team or agent owns becomes visible to anyone new.
- **`commission_templates`**: these hold split plans. Recommendation: keep them hidden from below until you decide (question 2).
- **`vendors`**: a brokerage's preferred-vendor list could flow down too. Question 3.
- `business_phone_numbers` and `organization_agent_settings`: stay as today.

## Part 3: Questions for Joseph

1. **Approve the fix for the setup tables listed above?** Recommendation: yes.
2. **Commission split plans:** should a brokerage's commission templates show to the teams and agents under it? Recommendation: not now. Agents would see the brokerage's split plans. Revisit when Trakkt commissions are built out.
3. **Vendors:** should a brokerage's vendor list show to its teams and agents? Recommendation: yes, read-only. It is a preferred-vendor list, not client data.
4. **Hiding a brokerage item:** should a team be able to hide a brokerage form or field it doesn't use? Recommendation: no for now. Brokerage setup is often compliance. If wanted later, it needs a new small table (a separate proposal).

## Part 4: Technical detail

### Database (migration `0009_setup_flows_down`, written only after approval)
For each listed table, the read rule gains one condition. "My account is above the row" already exists; the new condition is "the row's account is above mine":

```sql
alter policy <table>_select on public.<table> using (
  ((select app_private.my_account_paths()) @> account_path)   -- today: rows at or below my accounts
  or ((select app_private.my_account_paths()) <@ account_path) -- new: rows at accounts above mine
  or app_private.staff_in(array['owner','superadmin','support'])
);
```

- Insert, update and delete rules are unchanged (`has_permission(account_id, 'trakkt.configure')` or the existing rule per table).
- The down migration restores the current rule.
- Dry run on development (inside a rolled-back transaction, 2026-12-16):
  - Team owner before the change, seeing a brokerage field: 0. After: 1.
  - Team owner editing that brokerage field: 0 rows changed.
  - Agent at another brokerage, seeing KW Metro South's field: 0. Seeing The Daley Group's fields: 0.

### App changes (after the migration)
- Screens that list setup currently filter to "my accounts and below". They will read every row the database allows, and label rows from a higher level ("From KW Metro South", read-only).
- Admin screens show brokerage items read-only to a team admin.
- A new field's internal key must not repeat a key used by a level above, so a team field can never overwrite a brokerage field's value on a deal.
- Tests: add database tests for "flows down", "never across", "read-only from below".
