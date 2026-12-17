# Proposal 013: The remaining database changes for Pulse and Trakkt

**Status:** PENDING. Waiting for Joseph's APPROVED. No migration written yet.
**Written:** 2026-12-17
**Scope:** new tables and a few new columns, split into parts A to H, each approved separately. Nothing is dropped or renamed, and no existing data is lost.
**Why now:** almost every Pulse and Trakkt item that needs no database change is built (see `docs/PLAN-PULSE-TRAKKT.md`). What is left needs somewhere to store new kinds of information.

Every new table follows the same safety rules as today:

- **Who sees it:** only people on the account that owns the row, and the people above that account (team over agent, brokerage over team). ListApps staff see nothing unless you start a "View as" session, which is logged.
- **Who changes it:** settings (stages, rules, routes, goals) are changed by an account's owner or admin. Records about a person or deal (history, consent) are added by anyone who can see that person or deal.
- **Nothing is hard deleted** where it matters for history: stage history, consent records and export logs can never be deleted, only added to.
- **Nothing is hardcoded:** every stage, rule, route and goal is your data, edited in Customize.

---

## Part 0: Items that turned out to need no database change

Checked against the development database on 2026-12-17. These move to "build now" and are not part of this approval:

- **T13 Commission templates:** the table already exists and holds 3 templates from Sisu. It only needs screens.
- **T21 Closeout checklist:** your "CLOSED / Post Closeout of Tasks" task list already exists with a "when the stage is reached" trigger. What is missing is applying task lists automatically when their trigger is reached (part of T4). No new table is needed.
- **P18 Closeout updates on the person:** a person's address and tags already exist. When a deal closes, the app can offer "Set the buyer's address to the new home" and "Add the tag Closed 2026, Buyer 2026". No new table is needed.
- **T9, T11, T14:** already covered by your own forms and document types.

---

## Part A: Pulse pipelines and stage history (P8, and history for Trakkt T4)

**Problem:** a person has one free-text "stage" (all 162 say "client"). You can't set your own stages for people, and nothing records when a person or deal moved stage. That history is what reports like "how long from lead to appointment" need.

**Change:**

1. **People stages are your own list**, like deal stages, edited in Pulse Customize. Example: New lead, Attempting contact, Nurture, Appointment set, Client, Past client. You can have more than one list (for example Buyers and Sellers).
2. **Every stage move is recorded**, for people and deals: from, to, who and when. It shows on the person's or deal's timeline.
3. **Today's "client" value is kept:** a "Client" stage is created in your list and all 162 people are placed in it.

**New tables, in one sentence each:**

- `contact_pipelines`: the named lists of stages for people (for example "Buyers").
- `contact_stages`: the stages in each list, in your order.
- `stage_changes`: one row each time a person or deal changes stage (never deleted).

**New column:** `contacts.contact_stage_id` (the person's current stage). The old text `stage` stays until everything has moved over.

---

## Part B: Saved lists ("Beats") in folders (P24, P34)

**Problem:** Pulse People has filters, but you can't save a filter as a named list, put lists in folders, or see live counts. This is the Follow Up Boss "smart lists" feature, which you named Beats.

**Change:** save any combination of filters (stage, tag, source, owner, last touch older than N days, any date "in the next N days", a field that is missing, including your own fields) as a Beat. Beats live in folders, in your order, numbered, with live counts. A Beat is private to you unless you share it with your team.

**New tables:**

- `beat_folders`: the folders, in your order.
- `beats`: a saved list: its name, folder, order, owner, whether the team can see it, and the filters.

---

## Part C: Lead routing, ponds and lead groups (P13, P35, P36, P37, P44)

**Problem:** new leads are not routed to anyone automatically, and there is no shared pool agents can claim from.

**Change:**

1. **Lead flow per source:** for each lead source you choose who gets the lead: one agent, a lead group, or a pond. Also which follow-up starts. An open house lead goes to the hosting agent unless the office overrides it.
2. **Lead groups:** a named set of agents (or lenders). A lead goes to the first one who claims it, or round robin.
3. **Ponds:** a shared pool of people that anyone in the pond's group can claim. "Move to pond" is one click.
4. **Pause my leads:** an agent can pause new leads to themselves, for example on vacation.

**New tables:**

- `lead_routes`: for each lead source, who gets the lead and how.
- `lead_groups` and `lead_group_members`: the groups, and who is in each, with their round-robin turn.
- `ponds`: the shared pools and who may claim from each.

**New columns:**

- `contacts.pond_id`: which pond a person is in, if any.
- `account_memberships.leads_paused_until`: an agent's pause.

---

## Part D: Consent and do-not-contact (P14, P43)

**Problem:** when a lead comes in from a form, nothing records what they agreed to. Texting and emailing people requires that proof (federal and state rules, and carriers for texting). There is also no "do not contact" switch.

**Change:**

1. **Every captured lead stores its consent:** the exact words shown, the version, the time, the web address and the IP address. Text consent is a separate unchecked box, never pre-checked.
2. **Opt-outs are permanent records.** "Stop" or an unsubscribe adds a record and blocks that channel.
3. **Do not contact:** one switch on a person, with a reason, that blocks every send and every mass action.

**New table:** `consent_records`: one row each time a person gives or withdraws consent, per channel (email, text, call). Never deleted.

**New columns:** `contacts.do_not_contact` and `contacts.do_not_contact_reason`.

---

## Part E: Contact export and who may export (P15, P44)

**Problem:** the plan promises that an agent who leaves can download every contact they own, with no approval. And the design calls for an owner switch for who else may export. Exports must be logged.

**Change:**

1. **"Download my contacts"** for every agent, covering contacts they own, as a standard spreadsheet file. Always allowed.
2. **Export everything you can see** for owners and admins, and for anyone the owner turns it on for.
3. **Every export is logged:** who, when, how many people, which list. Owners see the log.

**New table:** `export_log`: one row per export (never deleted).

**New column:** `account_memberships.can_export`.

---

## Part F: Free-plan contact limit (P17)

**Problem:** the pricing plan says the free Pulse has a contact limit (about 2,500). Nothing enforces it.

**Change:** each subscription can carry a contact limit, or none for unlimited. At 90% the owner sees a notice. At the limit, new contacts are blocked with an upgrade message. Imports stop at the limit and say how many were left out. Nothing is ever deleted to get under it.

**New column:** `subscriptions.contact_limit`.

---

## Part G: Goals and scorecards (T20)

**Problem:** no production goals, so there are no "on track / behind" scorecards.

**Change:** set yearly goals for the team and for each agent: closed units, volume, GCI, and activity goals like appointments and contacts made. Goals can be split by month or spread evenly. Scorecards compare actual to goal for the year to date, and say whether it's on pace.

**New table:** `production_goals`: one row per goal (who, year, measure, target, optional monthly split).

---

## Part H: Business rules stored as data (T23)

**Problem:** some team rules live in people's heads. For example: "if this title company is used, the AFBA form is required", or "check the flood zone". CLAUDE.md forbids writing them into the code.

**Change:** in Trakkt Customize, write rules as "When [field or vendor or stage] is [value], then [require a document type / add a task / show a warning]". Rules run when a deal is saved, and their results show on the deal.

**New table:** `business_rules`: one row per rule: its condition, what it does, on or off.

---

## Questions for Joseph

1. Approve Part A (people stages and stage history)? Recommendation: yes. It's the base for Pulse reports.
2. Approve Part B (Beats)? Recommendation: yes. It's the biggest Follow Up Boss feature still missing.
3. Approve Part C (lead routing, ponds, groups)? Recommendation: yes, built after A and B.
4. Approve Part D (consent and do not contact)? Recommendation: yes. It's needed before any texting or email sending.
5. Approve Part E (contact export)? Recommendation: yes.
6. Approve Part F, and is 2,500 the right free limit? Recommendation: yes, 2,500. Pricing sheet: https://docs.google.com/spreadsheets/d/1W_ONus_u0qNsKfrUtqeLVIT8N0y_74qSud0f0bwQbUM/edit
7. Approve Part G (goals)? Recommendation: yes.
8. Approve Part H (business rules)? Recommendation: yes.

You can answer "Approve 013" for all of it, or name the parts, for example "Approve 013 A, B, D".

---

---

## Added 2026-12-17 from Joseph's notes in the Brain copy

### Part I: Archive transactions

- Contacts already have Archive and Restore (built). Transactions do not.
- Change: an Archive button on every transaction. Archived ones leave every list, board, calendar and report, stay findable under an "Archived" filter, and can be restored. Nothing is deleted.
- New columns: `transactions.archived_at`, `transactions.archived_by`.

### Part J: Collaborators with roles, from any account

- Today: `contact_shares` (share a person with a teammate) and `transaction_watchers` (follow a transaction) work only inside the team.
- Change: add anyone in ListApps (lender, title rep, an agent on another team) as a collaborator on a person, a transaction, or both, with a role (Lender, Co-agent, TC). They see only that record. Removable any time; every add and remove is logged.
- New table: `collaborators` (user, contact or transaction, role, added_by, removed_at). RLS: a collaborator reads only the rows named for them; never export, never the rest of the database.

### Naming: Deals or Transactions

- Joseph's note: maybe call them transactions so ListApps is not as close to Follow Up Boss. Screen wording only, no schema. Recommendation: yes, "Transactions" everywhere on screen. Waiting for Joseph's yes.

### Questions added

9. Part I, archive transactions? Recommendation: yes.
10. Part J, collaborators from any account? Recommendation: yes.
11. Rename Deals to Transactions on screen? Recommendation: yes.

---

## Technical detail (summary; full SQL is written only after approval)

- One migration per approved part, numbered from `0012` up (after 012 if that is approved first). Each has a down migration.
- Every new table has `id uuid`, `account_id`, `account_path ltree` (set by the existing trigger), `created_at`, `updated_at` and the existing RLS pattern on the account path. Settings tables use `owner`/`admin` write. Record tables use the same check as the parent contact or deal.
- `stage_changes`, `consent_records` and `export_log` get the existing prevent-delete trigger.
- `contact_stages` is backfilled with one "Client" stage per account that has contacts, and `contacts.contact_stage_id` is set from it.
- Indexes on every foreign key (the Supabase advisor flagged missing ones before).
- DB tests per part: RLS visibility up the tree, no cross-account reads, prevent-delete on history tables, and the backfill count matching 162.
