# Pulse (CRM) and Trakkt (Transactions): full feature plan

**Written:** 2026-12-16, after Joseph supplied the ListApps export ("ListApps-Claude-Code-Export.md") and said: "Primary goal is CRM and Transaction Database. Each of these should include ALL features we mentioned."

**Sources checked, line by line:** the export (Sections 1, 5.1, 6.5, 7, 9, 12.4, 13), the ListApps Master Spec, AI Brain doc "02 - Contract to Close and Transaction Rules", the Sisu export already loaded into development, and the live app and database.

**Status key:** Built = works live today. Partly = some of it works. Not built = nothing yet.

---

## Pulse (replaces Follow Up Boss)

| # | Feature | Source | Status |
|---|---|---|---|
| P1 | Contact list, new contact, contact page, edit details | Export 9.1 | Built |
| P2 | Every contact has an owner and an acquisition class | Export 7.1 | Built (D-015) |
| P3 | Contacts private to owner, people above them, and people shared with; share and unshare | Master Spec, export 7.1 | Built (D-018) |
| P4 | Tasks on a contact, on a deal, or both, with assignee; Mine/Everyone task list | Joseph, export 9.1 | Built |
| P5 | Notes on a contact | Export 9.1 | Built |
| P6 | Search contacts by name, phone, email | FUB parity | Built (search box on People: name, email, company, phone) |
| P7 | Log a call, text, email, meeting or showing that happened (communications log), shown as a timeline | Export 9.3 "Log a call, text or email that happened: Pulse" | Mostly (log a note, call, text, email, meeting or showing with when it happened; timeline filters by type. Call outcome chips wait on P26) |
| P8 | Contact pipelines with stages, and stage history | Export 9.1 (`contact_pipelines`, `contact_stage_history`) | Partly (one fixed stage field, no history) |
| P9 | Lead sources and lost reasons | Sisu import | Built (lead source and lost reason pickers in deal Details, from the account's own lists); Trakkt Customize > Lists adds, renames, groups and archives lead sources, and adds, renames, orders and removes unused lost reasons) |
| P10 | Relationships between contacts (spouse, co-buyer, referred by) | Sisu import (40 rows) | Built (Relationships panel on each person) |
| P11 | Custom fields | Sisu import (145 fields) | Built (Pulse Customize: your own fields on people; "More details" on each person to view and edit. The 145 Sisu fields are deal fields and stay in Trakkt) |
| P12 | Tags | FUB parity, closeout rules | Done (add and edit on the person; Tag filter and sortable Tags column on People) |
| P13 | Lead routing rules (open house: hosting agent gets the lead; office can override) | Export 9.1, 10.4 | Not built |
| P14 | Consent records on every captured lead: verbatim text, version, time, IP, source URL; separate unchecked SMS consent; opt-out suppression | Export 12.4 | Not built |
| P15 | Departure export: the agent downloads every contact they own, standard format, no approval | Export 7.1 | Not built |
| P16 | Offboarding inventory lists the agent's contacts as not transferable; retention policy shown at invite | Export 6.5, 7.1 | Not built (needs D-007 values) |
| P17 | Free-tier contact cap (about 2,500) | Export 5.1 | Not built |
| P18 | Closeout updates on the contact: new address (buyer), forwarding address (seller), tags "Closed [year]", "Buyer [year]", "Seller [year]" | Doc 02 Closing Out | Built |
| P19 | Follow Up Boss sync (pluggable adapter; one-way lead push first, two-way per Master Spec) | Export 9.1, Master Spec | Not built |
| P20 | Google Contacts two-way sync | Master Spec Contact Sync | Not built |
| P21 | Contact Sync rules: never merge same-name people; review queue for conflicts | Master Spec | Not built |
| P22 | Reach add-on (drips, bulk email, texting, Gmail sync) | Export 9.1 | Separate paid app, after Pulse |

### Added from the DaleyOS design spec (Joseph, 2026-12-16)

| # | Feature | Source | Status |
|---|---|---|---|
| P23 | Two-tier navigation and the spec look (dark module bar, tab strip, tables, red primary, blue links) | Design spec 01 to 07 | Partly (tokens, module bar, People table) |
| P24 | Saved filters / smart lists in a left rail, with live counts | Design spec 02, 03 | Not built |
| P25 | Person record in three columns: identity, composer plus timeline, widget rail (tasks, files, deals, collaborators) | Design spec 07, 09 | Partly (sections exist, not the layout) |
| P26 | Composer: note, email, text, log call with outcome chips | Design spec 09 | Partly (log only; sending is Reach) |
| P27 | Inbox: all, email, text, calls, voicemail, starred | Design spec 03 | Not built (needs Twilio and email sync) |
| P28 | Calendar: day, week, month, agenda | Design spec 03 | Built (appointments wait on P41) |
| P29 | Dashboard KPIs: new leads, contact attempts, speed to action, appointments next 30 days, deals next 30 days, with deltas | Design spec 09 | Built (team-wide; per agent later) |
| P30 | Reporting: agent activity, properties, lead sources, calls, texts, batch emails, marketing | Design spec 03 | Partly (lead sources on dashboard) |
| P31 | Admin: lead flow, groups, team, action plans, automations, ponds, email and text templates | Design spec 03 | Not built |
| P33 | Global search in the top bar across every app: people (open tasks incl. deal tasks, deals with status and closing date), deals, tasks, documents, vendors, forms and fields. ListVault designs, Openly and Curb join when built | Joseph 2026-12-16 (voice) | Built (ListVault and others pending those apps) |
| P32 | Collaborators on a person | Design spec 09 | Built as sharing (D-018) |

### Added from the Follow Up Boss tour (docs/spec/FUB-AS-USED.md, 2026-12-16)

| # | Feature | Source | Status |
|---|---|---|---|
| P34 | Beats in folders, user ordered and numbered, with live counts; filters on any field incl. custom fields, "in the next N days" on any date, "missing" a field, last contact age | FUB tour 1 | Not built |
| P35 | Ponds: shared pools of contacts agents can claim from | FUB tour 7 | Not built |
| P36 | Lead groups: first to claim or round robin, for agents and lenders | FUB tour 7 | Not built |
| P37 | Lead flow per source: assigned agent, lender, first response, which automation starts | FUB tour 7 | Not built (extends P13) |
| P38 | Automations: when stage changes, tag added, new lead or appointment set, then change stage, add or remove tag, move to pond, add task, notify someone, start an action plan | FUB tour 8 | Not built |
| P39 | Action plans in folders: timed steps of email, text and tasks | FUB tour 8 | Not built (sending is Reach) |
| P40 | Email and text templates in folders (written by the customer; no AI generation) | FUB tour 8 | Not built |
| P41 | Appointments with customer-defined types and outcomes, shown on the person and the calendar | FUB tour 9 | Not built |
| P42 | Shared inboxes per phone line with assigned, sent and closed | FUB tour 9 | Not built (needs Twilio, part of P27) |
| P43 | Do-not-contact flag that blocks every send and list | FUB tour 1 | Not built (part of P14) |
| P44 | Per-user export permission and agent self-pause of new leads | FUB tour 7 | Not built |

## Trakkt (replaces Sisu)

**Rule (Joseph, 2026-12-16, voice): everything is fully customizable, the way Sisu is built.** Only a few fields are locked: the transaction ID and the property address (address, city, state, ZIP). Every other field, and every form (Transaction Overview, Buyer Info, Listing Dates, Listing Intake, New Build, New Pending and the rest), is a setting the customer builds. The Daley Group forms are our own setup, not the product. Custom fields belong to whoever sets them up: a user, a team or a brokerage. Nothing customer-specific is hardcoded.

| # | Feature | Source | Status |
|---|---|---|---|
| T1 | Deal list, new deal, deal page, edit details, people on the deal | Export 9.1 | Built |
| T1c | Fields and forms builder (Admin): add fields of any type, build forms, reorder, mark required, archive | Joseph 2026-12-16 | Building |
| T1d | Fill in any form on the deal page (not just view) | Joseph 2026-12-16 | Building |
| T1e | Fields set at a brokerage show for every team and agent below it | Joseph 2026-12-16 | Needs a database rule change (approval) |
| T1b | Deals as a Kanban by stage, count and dollar total per column; tabs per record type | Design spec 03, 09 | Built |
| T2 | Tasks on deals, task lists and 419 task templates, apply a task list | Sisu import | Built |
| T3 | Task due dates calculated from contract dates (template offset + anchor) | Sisu templates (`due_offset_days`, `due_anchor`) | Done (set when a task list is applied; open tasks move when the deal date changes, unless their due date was changed by hand). Open: the 128 open imported Sisu tasks have no due date; filling them needs Joseph's OK |
| T4 | Stage progression: Under Contract, Hurdle 1, Awaiting Inspection, Hurdle 2, Awaiting Appraisal, Hurdle 3, Closing Scheduled, Clear to Close, Closed, Complete | Doc 02 | Partly (stages imported, moved by hand) |
| T5 | Status changes automatically from dates | Doc 02 | Built (lib/deal-status.ts: status moves forward from the dates when deal details are saved) |
| T6 | Closed cannot move to Complete until every task is done or not applicable | Doc 02 | Built (the last stage in the account's own order needs every task done or not needed) |
| T7 | All contract dates: offer, under contract, inspection, appraisal, other inspections, closing | Doc 02 TC-3 | Built (Key dates panel at the top of the deal's right column lists every built-in date and every date field of the account, soonest first, with due-date chips; D-UX-20) |
| T8 | Vendors on a deal (escrow, title, lender, warranty, inspector), vendor directory | Doc 02 TC-2 | Built (run 457: Admin > Vendors; Vendors panel on the deal page) |
| T9 | TC intake forms (TC-1 deal info, TC-2 vendors, TC-3 dates) with validation hints | Doc 02, Sisu import (13 forms, 580 fields) | Built (deal page Forms tab fills the account's own forms, with required marks and hints; forms are edited in Trakkt settings) |
| T10 | Documents: upload, review, delete rules | Export 9.1 | Built (D-015 delete rule) |
| T11 | Document folders and types, "Finalized" naming, required-document checklist | Doc 02 Dotloop rules | Mostly (required-document checklist on each deal from the account's own types, matched to the deal side). Open: folders and "Finalized" naming |
| T12 | Commission lines, paid status | Export 9.1 | Built |
| T13 | Commission templates; GCI vs what the team keeps after splits and referrals | Doc 02 Reporting | Built |
| T14 | Earnest money: amount, holder, due date, Needed/Received, receipt | Doc 02 | Built as the account's own fields (Earnest Money Amount, Held By, Due Date, Received on the TC-1 and New Pending forms; due dates can drive tasks via T3). Received sits only on the old TC-1 form; adding it to the current form is a settings change for Joseph |
| T15 | Tags on deals | Sisu import | Built (run 457: deal page panel; list filter next) |
| T16 | Watchers (people notified on a deal) | Schema | Built (run 457: deal page panel; notifications wait for email, D-005) |
| T17 | Email a deal's agent, TC and client from the deal, using the 56 email templates | Doc 02, Sisu import | Not built (needs a decision: Trakkt or Reach) |
| T18 | Production dashboard: GCI by month, closed by lead source | Export 9.2 | Built |
| T19 | Pending report: scheduled closings and commission by month; listing income = list price x (listing % minus buyer agent fee); buyer income default 2.75% | Doc 02 Reporting | Built (Pending income tab: by month, under contract, all open or closed; GCI or estimate from the account's percents) |
| T20 | Production goals and scorecards | Export 9.1 | Not built |
| T21 | Closeout checklist: ALTA, commission check, client address updates, production tracker row with loan type or cash | Doc 02 Closing Out | Built |
| T22 | Closed deals lock | Schema | Built |
| T23 | Business rules per account (for example AFBA required when a specific title company is used; flood zone check) stored as data, never hardcoded | Doc 02, CLAUDE.md | Not built |
| T24 | Integrations: Dotloop, KW Command, Earnnest, Sisu import refresh | Doc 02 | Not built, later |
| T25 | Trakkt writes listing status to the Core listing | Export 2.2 | Blocked until listings exist (Milestone 2) |

---

## Proposed order

**Phase 1: no database change needed (can start now)**
- P6 search, P7 communications log and timeline, P9 lost reasons, P10 relationships, P11 custom fields, P12 tags
- T3 due dates from contract dates, T4 to T6 stage rules, T7 all dates on the deal page, T8 vendors, T15 tags, T16 watchers, T19 pending report

**Phase 2: needs Joseph's approval of a schema proposal**
- Written up as proposal 013 (D-024), parts A to H, 2026-12-17. T9, T11 and T14 are covered without a schema change; T13, T21 and P18 need no new table and are built now.
- T4/T21 built 2026-12-17: task lists with a stage, status or field trigger start on their own when a deal newly reaches it. A list already on the deal is never added twice.
- T13 built 2026-12-17: commission templates in Trakkt Customize > Commissions (lines as % of GCI, % of what is left, or a flat amount, in order), applied on a deal from the Commission box. The 3 Sisu templates came over with names only; their lines need filling in.
- P18 built 2026-12-17: a Closing out box on closed deals offers, per client, the year tags (Closed, Buyer or Seller plus the closing year) and, for buyers, the home as their new address. Nothing changes until Update is clicked. Sellers get a link to add their new address.
- P28 built 2026-12-17: Pulse Calendar (day, week, month, agenda) with open tasks (mine or everyone) and every key date on open deals, including the account date fields. On phones month and week show as a list of days.
- P29 built 2026-12-17: Pulse Dashboard with new people (imports left out), contact attempts, speed to action (median wait to first touch), deal appointments and closings in the next 30 days, each with the 30 days before for comparison.
- P8 pipelines and stage history, P13 lead routing, P14 consent records, P15 departure export, P17 contact cap, P18 closeout fields
- T9 TC forms, T11 required-document checklist, T13 commission templates, T14 earnest money, T20 goals and scorecards, T21 closeout checklist, T23 business rules

**Phase 3: integrations (each needs accounts and keys Joseph enters himself)**
- P19 Follow Up Boss, P20 and P21 Google Contacts and Contact Sync, T24 Dotloop, Command, Earnnest

## Decisions needed from Joseph
- **D-019 Build order:** Pulse and Trakkt first, to the full list above, ahead of Openly and ListVault (the export's Section 13 lists this conflict).
- **T17:** Should sending a single email from a deal live in Trakkt, or wait for Reach?
- **Phase 3 first integration:** Follow Up Boss (Joseph, 2026-12-16).
- **D-007:** what happens to org-generated leads when an agent leaves (needed for P16).
- **Repo visibility:** the export says the GitHub repo is private; it is public today. The export file was not committed for that reason.

- 2026-12-17: Pulse Tasks (/pulse/tasks) built: tasks on people only, person required when adding; shares one list component with Trakkt Tasks. Trakkt Customize now edits stages, task lists (with tasks and due rules), documents and tags.
- 2026-12-17: P30 agent activity report built at /pulse/reports (calls, texts, emails, meetings, notes, tasks done per team member; 7, 30, 90 days or 12 months; sortable). Other P30 reports (properties, calls detail, batch emails, marketing) still open.
- 2026-12-17: P30 lead sources report built at /pulse/reports/sources (people, deals, closed, closing rate, GCI per source, all time).
