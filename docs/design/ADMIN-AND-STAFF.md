# ListApps Admin and Staff Design (addendum to Design Handoff v3)

Written December 16, 2026, 9:40 PM, after Joseph said he cannot make any edits to teams, brokerages or agents on the live site. Put this file in `docs/design/` beside `DESIGN-HANDOFF.md`. **CLAUDE.md still rules:** no migration without Joseph's `APPROVED` in `docs/DECISIONS.md`; customer-facing wording needs his OK.

Canvas page: **"Admin and staff"** at https://claude.ai/artifact/TbiD2vRhp4AAiHUCSvPqdj. Screens: `docs/design/screens/AdminMap.dc.html` (start here), `StaffAccounts`, `StaffAccountDetail`, `StaffApps`, `StaffLogs`, `StaffTeam`, `StaffSales`, `AccountPeople`, `AccountApps`, `AccountBrand`, `MyProfile`.

## 1. What the live site has today (checked in Chrome and in the code at commit 2ff8452)

- `/staff`: a read-only list of accounts and people, "Add a brokerage or team", "Add a person", send password reset, suspend, and "View as a customer". **No row can be opened or edited.** This is why Joseph cannot change anything.
- `/settings`: People for the current team (invite, resend, withdraw) and Hand-offs. Nothing else.
- `/trakkt/settings`: deal forms and custom fields, vendor offices, people and roles, income. Working.
- Pulse has no settings page.
- Tables that exist with no screen: `subscriptions`, `platform_theme`, `account_theme`, `brand_kits`, `agent_profiles`, `organization_agent_settings`, `audit_logs`, `impersonation_sessions`, `platform_staff`.

**Score: 7 built, 1 partly built, 21 missing, 2 later.** The full list with notes is the `AdminMap` screen.

## 2. Screens and routes

| Screen | Route | Who sees it |
|---|---|---|
| `StaffAccounts` | `/staff/accounts` | ListApps staff only |
| `StaffAccountDetail` | `/staff/accounts/[id]` with tabs Overview, People, Apps and seats, Settings control, Branding, Activity | Staff only |
| `StaffApps` | `/staff/apps` and `/staff/theme` | Staff Owner and Superadmin |
| `StaffLogs` | `/staff/view-as`, `/staff/sessions`, `/staff/audit` | Staff |
| `StaffTeam` | `/staff/team` and `/staff/team/[id]` | Staff Owner (Superadmin can view) |
| `StaffSales` | `/staff/sales` (later) | Sales admin, Sales, Owner, Superadmin |
| `AccountPeople` | `/settings/people`, `/settings/teams`, `/settings/hand-offs`, `/settings/activity` | Owners and admins of the account |
| `AccountApps` | `/settings/apps` and `/settings/control` | Owners and admins |
| `AccountBrand` | `/settings/profile` and `/settings/brand` | Owners and admins |
| `MyProfile` | `/settings/me`, `/settings/preferences`, `/settings/my-apps` (plus `/settings/email` from v3) | Everyone |

Settings uses one left menu in two groups: the current account (Team profile, People and invites, Teams and offices, Apps and seats, Who controls settings, Branding, Hand-offs, Activity, Billing later) and You (My profile, Email sending, My preferences, My apps). Members only see the You group plus read-only Team profile. The staff console has its own left menu (Customers, Platform, Safety) and a dark "Staff console" chip in the header; it never appears for customers.

## 3. Rules each screen must keep

- **Staff account detail:** every field editable by staff Owner and Superadmin. Changing **Sits under** (moving a team under another account or making it independent) shows a preview before saving: what moves, who will control settings, which apps stop or start flowing down, seats freed. It writes `audit_logs` and can be moved back. Needs **proposal 012** because it rewrites `account_path` on every row in the subtree.
- **Apps and seats:** turning an app on creates or updates a `subscriptions` row (plan, status, seats, `includes_descendants`). Turning it off sets status to ended; data goes read-only, never deleted (CLAUDE.md section 4).
- **Roles:** only Owner, Admin, Member, plus the Broker of record flag. Role changes are audited. An account always keeps at least one Owner.
- **Remove a person:** uses the existing offboarding workflow; contacts stay with the agent.
- **Staff team (`StaffTeam`):** Joseph asked to see everything here (December 16, 9:37 PM).
  - People list: name, email, staff role, status (active, invited, suspended), two-step sign-in on or off, last active; search and role filter; Edit, Suspend, Resend invite.
  - **Seats by role:** the most people each role may hold (Owner, Superadmin, Support, Sales admin, Sales), with minus and plus. Inviting past a full role is blocked until seats are raised. Only the Owner changes seats.
  - **Edit a staff member:** name, work email, role, reports to; **extra permissions** added on top of the role, each with an optional end date and logged with who granted it and why; which customers they may work on (all, only assigned accounts, or a state); require two-step sign-in; Save, Send password reset, Sign them out everywhere, Remove from staff (access ends at once, their sales prospects go to the Sales admin, nothing leaves the log).
  - **What each role can do:** a permission grid grouped Customers, Safety, Platform, Sales. Values are Yes, No or "With approval" (a Superadmin or the Owner approves each use, reason logged). The Owner can change any box except the Owner column.
  - Sales and Sales admin never read customer contacts, listings or deals (CLAUDE.md). Support makes changes while viewing as only with approval.
- **Sales team (`StaffSales`, later):** ListApps' own prospect database (brokerages and teams being sold to), stages New, Contacted, Demo booked, Trial, Signed; prospects with size, next step, rep and notes; "Convert to customer" creates the account, turns on the bought apps and invites the owner. Lives on the platform account and is completely separate from customer data. Rep commission waits on a decision. Build after the first offices sign.
- **View-as:** unchanged rules; the sessions table and steps become readable here.
- **Audit log:** read-only, filter by account and kind, export as CSV.
- **App status and early access:** live, coming soon, hidden per app (proposal 004 / D-023), plus an early-access list of accounts that may use a coming-soon app.
- **Branding:** team logo, colors and fonts on `brand_kits`; brokerage logo and `required_disclaimer_text` shown locked to anyone below the brokerage.
- **My profile:** writes `agent_profiles` (legal name, display name, mobile, email, license number and state, MLS agent ID, website, designations, bio, headshot). Belongs to the person and follows them.

## 4. Work order (add to STATUS.md under "Admin and staff")

- [ ] AD-1 Staff console shell: left menu, `/staff/accounts` tree with search and filters, open any row
- [ ] AD-2 Staff account detail: edit name, type, time zone, status; People tab with role changes, reset, remove
- [ ] AD-3 Staff Apps and seats tab: turn apps on and off on existing `subscriptions` (no new table)
- [ ] AD-4 Staff logs: view-as sessions with steps, audit log viewer
- [ ] AD-4b (P) Proposal 013 staff seats and per-person extra permissions (`platform_staff` gains seat limits per role and a `staff_permission_grants` table), then the Staff team page
- [ ] AD-5 (P) Proposal 012 move an account under another or make it independent
- [ ] AD-6 Settings left menu; People and invites with role changes and activity
- [ ] AD-7 Apps and seats (read-only from subscriptions) and Who controls settings (after proposal 006)
- [ ] AD-8 Team profile and Branding on `brand_kits`
- [ ] AD-9 My profile and My preferences on `agent_profiles` and the `user_preferences` table from proposal 006
- [ ] AD-10 Teams and offices page for brokerage owners and admins
- [ ] AD-11 App status and early access (after D-023), Platform theme editor
- [ ] AD-12 (P, later) Proposal 014 sales database (prospects, demos, trials, convert to customer), then the Sales team page

Do AD-1 to AD-4 first: they give Joseph control over every account without any new table.

## 5. Decisions for Joseph (add as PENDING)

- **D-AD-1 Make The Daley Group an independent team now** (Joseph said on December 16 it runs as an independent team), or keep it under KW Metro South until proposal 012 is done. Recommendation: move it with AD-5.
- **D-AD-2 Who on staff may edit customer accounts:** Owner and Superadmin only. Recommendation: yes.
- **D-AD-3 Can a team owner see the brokerage's settings above them:** read-only. Recommendation: yes.
- **D-AD-4 Default staff seats:** Owner 1, Superadmin 2, Support 3, Sales admin 1, Sales 4. Recommendation: start there; the Owner can change them.
- **D-AD-5 Sales rep commission** tracked in the sales database or elsewhere. Recommendation: decide when the sales team is hired.
