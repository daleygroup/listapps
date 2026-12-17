# Decisions log

Every business or schema decision lives here. Background runs add `PENDING` entries and never act on them until Joseph marks them `APPROVED` (or answers in the 7 AM digest and a session records his answer here with the date).

Format: ID, status, date, the question in plain language, options, recommendation, and Joseph's answer.

---

## D-001 Build approach: two tracks (Option C)
- **Status:** APPROVED by Joseph, 2026-10-21
- A clickable sample-data prototype of the eight-step loop for the October 30 conversations, built outside this repo, while the real platform is built continuously in this repo behind it.

## D-002 Daily check-in and stop rules
- **Status:** APPROVED by Joseph, 2026-10-21
- Background build runs several times a day. A digest every day at 7:00 AM Central with what was built, what broke, and the decisions waiting on him.
- When a run has to stop and wait on him, it emails joseph@dealwithdaley.com (only him) with `[ListApps WAITING]` or `[ListApps URGENT]` in the subject and a link to the stopped session.

## D-003 Milestone 1 schema
- **Status:** APPROVED by Joseph, 2026-10-21, as written including the Q1 to Q3 recommendations
- **Question:** Approve the 17-table Milestone 1 schema in `docs/proposals/001-milestone-1-schema.md` so migrations can be written. Part 1 of the proposal is a one-page plain-English summary.
- **Three small questions folded in (details in Part 5 of the proposal):**
  - Q1: Five more tables are platform-wide rather than per office: the brokerage library, agent profiles (they belong to the person), and ListApps' own permission rulebook, theme, and staff log. Recommendation: approve.
  - Q2: An agent's personal account sits outside the office tree, so nobody above them has authority over it. Recommendation: approve.
  - Q3: A subscription on the team you belong to covers you directly; "includes descendants" only decides whether it flows further down. Recommendation: approve.
- **Recommendation:** approve as written. Reply "D-003 approved" or list changes.
- **Joseph's answer (2026-10-21, in session https://claude.ai/code/session_01NtLQdRAthxvEgDdBr758XT):** "003 approved." D-004, D-005, and D-007 were not part of this answer and stay PENDING.

## D-004 Development database for background runs
- **Status:** APPROVED by Joseph, 2026-11-23, option (c), development only
- **Question:** Background runs test against a throwaway database inside each run. To test real logins, they need the `listapps-development` Supabase project. Has it been created?
- **Options:** (a) Joseph creates `listapps-development` in Supabase (free tier) and adds its URL and keys to the scheduled build task's environment; (b) keep testing locally only until Milestone 1 tables are approved, then decide.
- **Recommendation:** (b) now, (a) by the time D-003 is approved. Never production.
- **Progress (2026-10-29, run 64):** a Supabase email to Joseph shows `listapps-development` exists (ID tywrremkivggoigafsoq) and is flagged for pausing because nothing uses it. Its URL and keys are still not in the build environment, so this stays PENDING. Recommendation: do not upgrade to Pro; a pause is free to undo within 90 days and daily build use will keep it active.
- **Progress (2026-10-30, run 72):** Supabase emailed at 03:17 UTC that `listapps-development` is now paused. Nothing is lost: Joseph can unpause it free from the Supabase dashboard any time before about 2027-01-28 (90 days). When adding the D-004 variables, unpause it first. Still no Pro upgrade recommended.
- **Progress (2026-11-22, run 261):** Supabase emailed at 17:59 UTC that an app named "Claude" was given access to the `listapps` Supabase organization, so the Supabase connector now appears to be connected. Runs have **not** used it: CLAUDE.md allows a hosted database only when its keys are in the build environment and this entry approves it. New option (c): Joseph approves runs using the Supabase connector for `listapps-development` only (unpause it, read its URL and public keys, apply approved migrations there, never touch any other project). Recommendation: (a) is still the simplest and safest; if Joseph prefers (c), reply "approve D-004 option c, development only". If Joseph did not authorize that Claude app himself, revoke it at Supabase dashboard > Organization > Apps.
- **Joseph's answer (2026-11-23, live in session https://claude.ai/code/session_01CS8sxCNfULYPV186zgPsYr):** asked to choose between adding keys himself or the connector, he replied "Can you handle this on your own since you have the supabase connector now?" Recorded as option (c). Scope: runs may use the Supabase connector on `listapps-development` (tywrremkivggoigafsoq) only: unpause it, read its URL and publishable keys, apply migrations already approved in this file, run read-only checks. Never any other project, never production, never create projects, never upgrade the plan. The other project in the organization (`bolt-native-database-66139330`) is off limits. The session that took the answer unpaused `listapps-development` the same day.
- **Progress (2026-11-23, run 270):** project confirmed healthy and empty. A background run's attempt to apply migration 0001 through the connector was refused by the unattended session's permission guard, so scheduled runs cannot apply schema this way on their own. Needs Joseph to either approve the migrations in a live session or add `DATABASE_URL` for `listapps-development` to the build environment (option a). Approval itself stands; this is only how it gets carried out.
- **Progress (2026-12-05, run 363):** Supabase emailed at 11:13 UTC that an app named "Bolt" (bolt.new) was authorized on the `listapps` Supabase organization. Since then the connector's read-only checks on `listapps-development` fail with "password authentication failed" (project status still healthy), which usually means the database password was reset. Nothing was changed by this run. If Joseph connected Bolt himself, no action is needed beyond knowing the old password no longer works (use the new one if adding `DATABASE_URL`). If he did not, revoke it at Supabase dashboard > Organization > Apps and reset the database password.

- **Status:** APPROVED by Joseph 2026-12-16: Resend (typed "logged in with google on Email Service for resend", answering the recommendation of Resend). Wiring needs a Resend API key in Vercel, which Joseph enters himself, and a verified sending domain.
- **Status:** PENDING
- **Options:** Resend (free tier covers 3,000 emails a month, simplest setup), Supabase's built-in email (fine for testing, rate limited, not for customers), Postmark.
- **Recommendation:** Resend, sending from a subdomain such as `mail.listapps.co` so ListApps email never affects dealwithdaley.com deliverability.

## D-006 OHDibs non-renewal notice date
- **Status:** PENDING (Joseph checking the contract)
- This date sets how hard the real build has to push toward the December target.

## D-007 Default data policies when people or teams leave
- **Status:** PENDING (not blocking anything yet; contacts arrive in a later milestone)
- **Question 1, leads when an agent leaves:** the agent always keeps every contact they own, no exceptions. The only question is whether the office or team *also* keeps a copy of leads that came from office-generated sources (office listings, office-paid marketing), which the database calls `org_generated`.
  - Option A: the account also keeps a copy of `org_generated` leads. Nobody loses anything; matches what most brokerage agreements already say.
  - Option B: the account keeps no copy. Most agent-friendly; some brokers will object.
  - Option C: no default; each office picks during setup and the choice is shown to agents when they accept an invite.
  - **Recommendation:** C for the demo offices, with A pre-selected. The agent's own copy is guaranteed either way.
- **Question 2, data when a whole team leaves an office:** does the team take its data, or does the office keep it?
  - Option A: the team takes its data and the office keeps a copy of office-generated items.
  - Option B: the office keeps everything and the team gets an export.
  - **Recommendation:** A, and have it written into the customer agreement, since the software should enforce the contract, not invent it.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-008 Invitation email must match the sign-in email
- **Status:** PENDING (not blocking; built the strict way for now, easy to loosen)
- **Question:** When someone opens an invitation link, must they sign in with the exact email address the invitation was sent to?
- **Option A (built now):** yes. A forwarded link does nothing for anyone else. If an agent wants to use a different address (for example a personal Gmail for "Sign in with Google"), the inviter resends the invitation to that address.
- **Option B:** anyone signed in who holds the link can accept it. Fewer support calls, but a forwarded or leaked link lets the wrong person into an office's data.
- **Recommendation:** A. It costs an occasional resend and protects every office's data.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-009 Until invitation email is set up, may the inviter copy the link and send it themselves?
- **Status:** PENDING (not blocking other work; only matters if D-005 is not done before the demo office is set up)
- **Question:** Invitation emails need the email service (D-005). Until then, should the "invite someone" screen show the inviter the one-time join link so they can text or email it to the agent themselves?
- **Option A:** yes, show a "copy link" button after inviting, and also once D-005 is live as a backup. Safe because the link only works for the exact email it was sent to (D-008), expires in 7 days, and works once. Lets the demo office be set up even if email is late.
- **Option B:** no, links only ever go out by email. Simplest story, but nobody can join until D-005 is done.
- **Recommendation:** A. It removes D-005 from the demo's critical path at no real risk, given D-008.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-010 Wording of the "ListApps support viewed your account" email
- **Status:** PENDING (not blocking; nothing is sent until D-005, and the draft is already built so only the words change)
- **Question:** When ListApps staff view someone's account, that person is emailed afterward (required by CLAUDE.md). Is this wording right? It is the first customer-facing email the platform sends.
- **Draft subject:** "ListApps support viewed your account" (or "ListApps support viewed and was allowed to change your account" if the session ever had permission to make changes)
- **Draft body:**
  - Hi Avery,
  - Sam Support from ListApps support viewed your ListApps account on Thursday, October 22, 2026, from 9:05 AM CDT to 9:40 AM CDT.
  - Reason given: Ticket 42: listing not showing
  - This was view only. Nothing in your account could be changed. (Or, if changes were allowed: "For part of this session they were allowed to make changes. Reason given for that: ... Every change is recorded.")
  - 3 actions were logged during the session.
  - ListApps staff can never export your contacts, change your password or email address, change your billing, or delete anything in your account.
  - If you did not expect this, contact ListApps support and we will walk you through exactly what was viewed.
  - ListApps
- **Sub-questions:**
  - Q1: Show the person the staff member's stated reason? Recommendation: yes. It is the most reassuring line in the email, and it makes staff write good reasons.
  - Q2: Show the staff member's real name, or just "ListApps support"? Recommendation: real name. It matches the promise that every access is accountable.
  - Q3: Where does "contact ListApps support" point (a support email address, or replies to this email)? Needs an address once D-005 is set up. Recommendation: a support@ address on the same sending domain.
- **Recommendation:** approve as drafted with Q1 and Q2 yes, and name the support address with D-005. Reply "D-010 approved" or send changes.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-011 Wording of the invitation email
- **Status:** PENDING (not blocking; nothing is sent until D-005, and the draft is already built so only the words change)
- **Question:** Is this the right wording for the email an agent gets when they are invited into an office or team? It is the first email most agents will ever get from ListApps.
- **Draft subject:** "Olive Owner invited you to join The Daley Group on ListApps"
- **Draft body:**
  - Hi,
  - Olive Owner invited you to join The Daley Group on ListApps as a member.
  - Open this link to accept: (link)
  - The link works once, only for this email address (agent@example.com), and expires Thursday, October 29 at 10:00 AM CDT.
  - If this office has a policy on shared leads, you will see it before you join. Every contact you own stays yours if you ever leave.
  - If you were not expecting this, you can ignore this email. Nobody joins anything unless you open the link and accept.
  - ListApps
- **Sub-questions:**
  - Q1: Include the "every contact you own stays yours" promise in the invitation itself? Recommendation: yes. It is the product guarantee and the best first impression for an agent wary of a new platform.
  - Q2: Greet by name? We usually do not know the invited person's name yet, so "Hi," is the honest default. Recommendation: keep "Hi,".
- **Recommendation:** approve as drafted. Reply "D-011 approved" or send changes.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-012 Where to run the app so sign-in can be tested
- **Status:** ANSWERED by D-014 on 2026-12-16 (option a: Vercel, development variables only, https://listapps-rose.vercel.app)
- **Why:** the database is set up (2026-12-06), but the cloud machines that run background builds cannot connect to it directly, so they cannot run the app with real logins. Milestone 1 hand checks (sign in, invite, impersonate, remove a member) need the app running on the internet against the development database.
- **Options:**
  - (a) Joseph creates a free Vercel account (Hobby plan), connects it to the `daleygroup/listapps` GitHub repo, and pastes the development variables into Vercel. Every push then gets a private preview link. Vercel is already the chosen host in docs/02.
  - (b) Run it on Joseph's own computer through the desktop app. Works, but only while his computer is on.
- **Recommendation:** (a). Development variables only; production stays untouched.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-013 May runs write the Milestone 2 proposal while Milestone 1 checks wait?
- **Status:** PENDING
- **Why:** every Milestone 1 task is built and waits only on hand checks, which wait on D-012 (somewhere to run the app). STATUS.md says not to start Milestone 2 until Milestone 1 is verified, so background runs sit idle. The mid-December target needs lightweight listings (Milestone 2) and Openly claims (Milestone 3) after this.
- **Options:**
  - (a) Yes: runs write `docs/proposals/002-milestone-2-listings.md` now (the five tables from CLAUDE.md section 12: properties, listings, listing assignments, listing status history, basic listing photos), in plain language with the privacy rules, and add it here as PENDING. No migrations and no screens until Joseph approves it and Milestone 1 is verified.
  - (b) No: wait until Milestone 1 is verified by hand, as STATUS.md says today.
- **Recommendation:** (a). It is paperwork only, nothing gets built ahead, and it turns idle runs into a proposal ready for Joseph to read, which saves days against the December target.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-014 Pulse and Trakkt first, to replace Follow Up Boss and Sisu
- **Status:** APPROVED by Joseph, 2026-12-16, live in a Claude Code desktop session
- **What Joseph decided:** CRM and transaction management come first, ahead of the build order in CLAUDE.md 12b, so the team can stop paying for Follow Up Boss and Sisu. He approved the schema and the data import live ("Yes, it's approved", "Yes, start building", "Yes, merge it").
- **What exists:** migration `0005_pulse_trakkt_core` (31 tables: contacts, phones, relationships, pipeline stages, forms and custom fields, vendors, email templates, task lists and templates, transactions and their people, tags, watchers, tasks, documents, commission templates and lines, email messages, business phone numbers, calls, activities, lead sources, lost reasons). Every table has `account_id`, `account_path`, RLS by path prefix, audit triggers on transactions and contacts, and a lock on closed transactions. Applied to `listapps-development` on 2026-12-16 and recorded in `listapps_meta.schema_migrations`.
- **Data:** the Sisu export for The Daley Group was imported into development (140 transactions, 162 contacts, forms, task templates, vendors, email templates). The import tooling was removed afterwards.
- **Screens:** `/trakkt` (deals list and deal page with forms, tasks, notes, status), `/trakkt/tasks`, `/pulse` (contacts and contact page). They read as the signed-in person, so RLS decides what each person sees.
- **Hosting (answers D-012):** the app runs on Vercel (project `listapps`, https://listapps-rose.vercel.app), development variables only. The home page is a private "coming soon" page with a Team login button and is not indexed.
- **Brand:** blue `#2563eb`, Inter, the stacked-layers mark, matching the earlier ListApps site. Real logo files come from the ListApps folder in the AI Brain when Joseph's export lands.
- **For background runs:** treat Pulse and Trakkt as in scope. Do not rewrite or drop these tables; propose changes the normal way.

## D-015 Close three security gaps in the Pulse and Trakkt tables
- **Status:** APPROVED by Joseph, 2026-12-16 ("Approve D-015", typed in a Claude Code desktop session). Applied to development as migration 0007 the same day.
- **Why:** new automated tests (`lib/db/pulse-trakkt.db.test.ts`) found three places where the D-014 tables break rules in CLAUDE.md. Nothing is exposed today (no ListApps staff accounts exist in development, two active members), but each should be fixed before a second agent or any staff account is added. Details in `docs/proposals/003-pulse-trakkt-security-fixes.md`.
- **The three gaps:**
  - Gap 1: ListApps **sales** staff can read every customer's contacts, deals, commission splits and deal documents. CLAUDE.md forbids this. Fix: only owner, superadmin and support staff may read, the same rule Milestone 1 uses.
  - Gap 2: all 162 imported contacts have **no owner**, and there is no "how was this contact acquired" field, so the "your contacts stay yours when you leave" guarantee cannot be enforced. Fix: add the field and give every contact an owner.
  - Gap 3: anyone who can see a deal can **permanently delete its documents**. Fix: only the uploader or an owner or admin may delete, and every deletion is logged.
- **Questions for Joseph:**
  - Q1: Approve the Gap 1 fix? Recommendation: yes.
  - Q2: Who owns the 162 imported contacts? Recommendation: Joseph, marked "agent imported", unless the Sisu file's assigned agent should be used.
  - Q3: Deal documents: uploader or admin may delete with a log entry (recommended), or never deletable at all?
- **Recommendation:** approve all three as proposed. Reply "D-015 approved" (with an answer to Q2 if not Joseph) or send changes. The contact backfill touches real data, so it would be applied with Joseph present, like migration 0005.
- **Joseph's answer:** "Approve D-015". All three fixes as recommended. Q2: the 162 imported contacts are owned by the owner of the account they were imported into (Joseph for The Daley Group), class `agent_imported`. Q3: uploader or owner/admin may delete, logged.

## D-016 Owner admin panel, staff menu, and a people lookup for "View as"
- **Status:** APPROVED by Joseph, 2026-12-16, live in a Claude Code desktop session
- **What Joseph decided:** as the ListApps owner he needs one place to create brokerages, teams and people, send password resets, suspend people, and make test accounts he can step into, without signing up again ("I wanna be able just to create the account and then assume it"). Staff get a Staff menu in the header on every page instead of typing staff URLs. The "View as" email box becomes a lookup of everyone below the signed-in staff member ("I should be able to see everyone's account, but none of the accounts beneath me should be able to access the highest account... ONLY available to STAFF accounts").
- **This replaces** the earlier rule in `lib/services/staff-tools.ts` that staff type an exact email with no browsable list.
- **What exists:** `/staff` (owner and superadmin): brokerages and teams, people, create, password reset email, suspend and reactivate, test users (password set by staff, "Sign in as", "Back to my account", delete). Real people are never deleted, only suspended. Signing in as someone is for test users only and is written to `audit_logs`; real people are still viewed only through the logged, view-only impersonation session. The lookup lists active customers only: staff accounts never appear and the database refuses them as a target. Joseph's user is `platform_staff` owner in development.
- **Also:** Pulse and Trakkt lists show only the signed-in person's own accounts, so staff (who can read every account under RLS) do not see other customers' or test teams' records mixed into their own.

## D-017 What "Delete test user" should do
- **Status:** APPROVED by Joseph 2026-12-16 (Joseph typed "All others approved" on 2026-12-16, answering a numbered list that recommended this as written: suspend the test login and hide it instead of a full delete).
- **Why:** run 456 found that the "Delete" button for test users on `/staff` can never succeed. Since Milestone 1 the database refuses to delete any membership row ("nothing is ever deleted"), and every user has at least their personal account membership. Today the button now shows a plain message ("Test users cannot be fully deleted yet... Suspend them instead") and changes nothing; before this run it failed with an unhandled error.
- **Options:**
  - (a) "Delete" becomes "Retire": the test user can no longer sign in, their memberships are marked removed, and they drop off the people list. Records stay. No database change needed, so a background run can build it.
  - (b) A small migration that lets test users (and only test users) have their memberships truly deleted. Needs Joseph's approval and a live session to apply.
- **Recommendation:** (a). It keeps the "nothing is ever deleted" rule with no exceptions, and it gives you the same result in practice: the test account is gone from your lists and cannot sign in.
- **Also, from the same run (no decision needed, just so you know):** "test user" was stored in a place every person can edit about themselves, so a real person could have marked themselves as a test user, which the panel would then let staff delete or sign in as. Fixed: the marker now lives where only the server can write it. The one test user already in development was marked the old way, so it now shows as a real person (safe: it cannot be deleted or signed into from the panel). To fix it, create a fresh test user, or in your next live session run one line to re-mark it.
- **Joseph's answer:** (a) Retire, approved 2026-12-16.

## D-018 Contacts are private to their owner, the people above them, and anyone they share with
- **Status:** APPROVED by Joseph, 2026-12-16 ("Yes, build D-017", typed in a Claude Code desktop session, answering the proposal written there as "D-017"; renumbered D-018 because D-017 was already taken).
- **Why:** the ListApps Master Spec (Contact Sync): contacts belong to whoever imported them and are never visible to others without sharing. D-015 gave every contact an owner but everyone in the account could still see every contact.
- **The rule:**
  - A contact is visible to its owner; to owners and admins of its account or any account above it (team leaders, brokers); to people the contact is shared with; and to ListApps owner, superadmin and support staff.
  - Plain team members no longer see each other's contacts.
  - Only the owner, or an owner/admin above, can share or unshare. A shared person can view and work the contact but cannot reshare it. Shares and unshares are logged.
  - A contact's phones, relationships, notes/activities, calls and emails follow the contact. A task on a deal stays visible with the deal; a task tied only to a hidden contact is visible to its assignee.
  - A person can only create a contact owned by themselves, unless they are an owner or admin above.
- **Change:** migration `0008_contact_privacy` (new table `contact_shares`, helper `app_private.can_see_contact`, new select/insert/update policies). Reversible.

## D-019 Pulse and Trakkt first, with every feature mentioned
- **Status:** APPROVED by Joseph, 2026-12-16 (typed in a Claude Code desktop session with the ListApps export attached): "Primary goal is CRM and Transaction Database - each of these should include ALL features we mentioned."
- **Effect:** Pulse and Trakkt are built to the full checklist in `docs/PLAN-PULSE-TRAKKT.md` before Openly, ListVault and Curb. This settles the build-order conflict in the export's Section 13.
- **First integration (Phase 3):** Follow Up Boss, chosen by Joseph 2026-12-16 ("Follow Up Boss"). Google Contacts comes after.

## D-020 A brokerage's setup flows down to its teams and agents
- **Status:** APPROVED by Joseph 2026-12-16 (Joseph typed "All others approved" on 2026-12-16, answering a numbered list that recommended this as written). Proposal: `docs/proposals/005-setup-flows-down.md`. Asked for by Joseph 2026-12-16 ("Write it up") after the fields and forms builder shipped.
- **What it does:** fields, forms, stages, lead sources, lost reasons, tags, document types and folders, task lists, task templates and email templates made at a brokerage become visible, read-only, to every team and agent under it. Customer data is unchanged. Other brokerages still see nothing.
- **Open questions:** commission split plans (recommend not yet), vendors (recommend yes), letting a team hide a brokerage item (recommend not now).

## D-021 Vendor companies (offices) with their people, added to a deal in one step
- **Status:** APPROVED by Joseph 2026-12-16 (typed "Approve D-021", answering "Do you approve D-021 as written, with people pre-ticked when you add an office or loan officer to a deal?"). Includes the loan officer team (works-with) link, role sets by vendor type, pre-ticked people, and proposing groupings of the 48 imported vendors for him to confirm. Migration `0009_vendor_companies`. Proposal: `docs/proposals/006-vendor-companies-and-people.md`. From Joseph's voice instructions 2026-12-16 ("maybe you have a company database and then you have the people who work at those companies... if we say it's closing with Reli Pelham, it automatically applies the closing attorney, the closing coordinator, and the pre closer").
- **What it does:** a company is one office (address, office phone, fax); people belong to it with their own title, email, direct line and mobile; marked people join a deal automatically when the office is added.
- **Open questions:** auto-add straight away or pre-ticked (recommend pre-ticked); starting role suggestions; whether I propose groupings of the 48 imported vendors for Joseph to confirm (recommend yes).

## D-022 Pending income report and per-account income settings (Trakkt T19)
- **Status:** APPROVED by Joseph 2026-12-16 (typed "Approve D-022", answering "Do you approve D-022 as written?"), with the recommendations: team keeps subtracts every commission line; a listing with no BAC % uses the default buyer %. Migration `0010_income_settings`. Proposal: `docs/proposals/007-income-report-settings.md`.
- **What it does:** Reporting > Pending income shows closings, volume, GCI and what the team keeps by month. GCI is the deal's own figure, else an estimate (listing: price x (LAC % minus BAC %); buyer: price x BAC % or the account's default buyer %, 2.75% for The Daley Group). One small table holds each account's default buyer % and which custom fields hold the listing and buyer agent %.
- **Open questions:** team keeps from every commission line or only paid ones (recommend every line); a listing with no BAC % uses the default buyer % (recommend yes).

## D-UX (Design Handoff v3, recorded 2026-12-16 from the AI Brain)
- **Status:** APPROVED by Joseph 2026-12-16 (Joseph typed "All others approved" on 2026-12-16, answering a numbered list that recommended this as written: confirm D-UX-0 to D-UX-9 and D-UX-20 to D-UX-35 as written). Section 11 items (D-UX-4, 10 to 19, 36 to 38) stay PENDING; they were not on the list.
- **Built so far without a migration:** UX-1 design system foundation (tokens added, muted text darkened per D-UX-34, Inter, logos, app icons, `[data-app]` scoping, `.app-menu`) and UX-20 due-date chips (D-UX-21). Existing colors (red primary, dark top bar) stay until the header and menu bar plan (UX-4, UX-5) is shown to Joseph.
- **Numbering:** the brief's proposals 004 to 011 clash with proposals already in this repo (005 setup flows down, 006 vendor offices, 007 income). When written they take the next free numbers from 008 up.

## D-023 Which apps are open: Pulse and Trakkt on, placeholders coming soon (UX-3)
- **Status:** APPROVED by Joseph 2026-12-16 (Joseph typed "All others approved" on 2026-12-16, answering a numbered list that recommended this as written, including The Daley Group's free Pulse and Trakkt subscriptions until billing exists). Proposal: `docs/proposals/004-application-statuses.md`.
- **What it does:** Pulse and Trakkt become available; Openly, ListVault and Curb become coming soon; Stash is added; switcher order follows the build order. The Daley Group gets Pulse and Trakkt turned on, free, until billing exists.

## D-AD Admin and staff decisions (from docs/design/ADMIN-AND-STAFF.md)

- **Status:** D-AD-1, D-AD-2, D-AD-3 and D-AD-4 APPROVED by Joseph 2026-12-16 (Joseph typed "All others approved" on 2026-12-16, answering a numbered list that recommended this as written). D-AD-1 is done through proposal 012, which still needs its own APPROVED before anything moves. D-AD-5 (sales commission) stays open until the sales team is hired.
- **D-AD-1** Make The Daley Group an independent team now, or keep it under KW Metro South until proposal 012 is done. Recommendation: move it with AD-5.
- **D-AD-2** Only staff Owner and Superadmin may edit customer accounts. Recommendation: yes. (AD-2 is built this way already; it is the stricter choice.)
- **D-AD-3** A team owner can see the brokerage's settings above them, read-only. Recommendation: yes.
- **D-AD-4** Default staff seats: Owner 1, Superadmin 2, Support 3, Sales admin 1, Sales 4. Recommendation: start there; the Owner can change them.
- **D-AD-5** Where sales rep commission is tracked. Recommendation: decide when the sales team is hired.

## D-LIST Joseph's design-session decisions (December 16, 2026, 9:45 PM)

- **Status:** DECIDED by Joseph in the design canvas session, as written in the AI Brain doc "00 - ListApps Brain" (read 2026-12-16 night; not heard from Joseph directly in this repo's sessions). Code-only items are being built; anything needing a table still needs a proposal and APPROVED.
- **List rule:** every list in every app has a header row naming each column, sorts by any column both ways, has filters and a column chooser, and alternates row colors. Trakkt deals sort by closing date, status and main status.
- **Two task databases:** Pulse follow-ups are always on a person; Trakkt deal tasks are always on a deal; they never mix. (The current `tasks` table holds both; separating them needs a proposal.)
- **Pulse People:** saved filtered lists called Beats, in folders; Assigned-to filter (everyone, me, ponds, team); mass actions; an owner toggle for who may export. Pulse tabs sit in the header beside the app name.
- **Sign Desk envelopes:** named after the packet, can be renamed, audit keeps every earlier name; every signature in a finalized PDF links to a public verification page with names and phones masked.
- **Quiet hours:** no push notifications for this project from midnight to 6 AM Central.

## D-024 The remaining Pulse and Trakkt tables (proposal 013)
- **Status:** PENDING. Proposal: `docs/proposals/013-pulse-trakkt-remaining-tables.md`. Each part can be approved on its own ("Approve 013" for all, or "Approve 013 A, B, D").
- **Parts:** A people stages and stage history (P8, T4 history); B saved lists called Beats, in folders (P24, P34); C lead routing, ponds and lead groups (P13, P35 to P37, P44 pause); D consent records and do not contact (P14, P43); E contact export and who may export (P15, P44); F free-plan contact limit, recommended 2,500 (P17); G goals and scorecards (T20); H business rules stored as data (T23).
- **Not in it (no table needed, build now):** T13 commission template screens, T21 closeout checklist via task list triggers, P18 closeout updates on the person.
- **Added 2026-12-17 from Joseph's notes:** I archive transactions; J collaborators with roles from any account. Open naming question: rename Deals to Transactions on screen (recommended yes).
