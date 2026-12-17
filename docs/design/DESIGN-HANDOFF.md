# ListApps Design Handoff v3: Website, App Shell, Deals, Pulse, Settings, Email, ListVault and Curb

Written December 16, 2026 for Claude Code working in `daleygroup/listapps`. Updated the same evening as v3 after Joseph reviewed v2 (section 3b is new). This one brief replaces v1 and v2; nothing earlier was dropped. Put this whole folder at `docs/design/` in the repo.

**Read `CLAUDE.md` first. Nothing here overrides it.** Every new table or migration still needs a written proposal and Joseph's `APPROVED` in `docs/DECISIONS.md` before any migration is written. Customer-facing wording not in this brief also needs his OK.

**Design sources**

- Live canvas: https://claude.ai/artifact/TbiD2vRhp4AAiHUCSvPqdj (3 pages: Marketing site, Signed-in app, Design system)
- The screens as files: `docs/design/screens/*.dc.html`. Plain HTML with inline styles; read the markup for layout, spacing and copy, and the `<script>` at the bottom for the sample data and icon paths. `{{holes}}`, `<sc-for>`, `<sc-if>` and `support.js` belong to the design tool: **do not copy them into the app.** Rebuild in Next.js and Tailwind using the tokens.
- Ready-to-use design system: `docs/design/design-system/` (tokens, Tailwind theme, app registry, logo files). See its `DESIGN-SYSTEM.md`.

| Screen file | Route | Section |
|---|---|---|
| `Main.dc.html` | `/` | 6.1 |
| `Pricing.dc.html` | `/pricing` | 6.2 |
| `AppOpenly.dc.html` | `/apps/openly` (template for `/apps/[slug]`) | 6.3 |
| `SignIn.dc.html` | `/sign-in` | 6.4 |
| `Launchpad.dc.html` | `/home` | 6.5 |
| `MobileHome.dc.html` | `/home` at phone width | 6.6 |
| `TrakktDeals.dc.html` | `/trakkt` with the app switcher open | 6.7, 5.2 |
| `TrakktDeal.dc.html` | `/trakkt/[id]` | 6.8 |
| `NewDeal.dc.html` | `/trakkt/new` (dialog) | 6.9 |
| `PulseContact.dc.html` | `/pulse/[id]` | 6.10 |
| `Customize.dc.html` | `/trakkt/settings/fields` (pattern for every app's settings) | 6.11, 8.3 |
| `EmailSending.dc.html` | `/settings/email` | 6.12, 8.4 |
| `ListVaultLibraries.dc.html` | `/listvault/collections` | 6.13, 8.6, 3b |
| `ListVaultDesigner.dc.html` | `/listvault/designer/[templateId]` | 6.14, 8.6 |
| `ComingSoon.dc.html` | any app not built or not on the account | 6.15 |
| `OpenlyBoard.dc.html` | `/openly` (reference only, later) | 6.16 |
| `DesignSystem.dc.html` | not a route; the visual spec | 4 |

---

## 1. What was reviewed

- AI Brain ListApps folder: `00 - ListApps Brain`, `11 - ListApps Master Spec`, `12 - Competitor Teardown: Listing Power Tools`, `04 - Brand and Logos`; Business Brain `07 - Sisu Audit and Trakkt Requirements`; the Sisu Export of December 16, 2026, including all 30 Sisu admin pages (forms, custom fields, field settings, stages, statuses, tags, task lists and task editor, notifications, e-sign templates, folders, document types, roadmap builder, board fields, roles, groups, lost reasons, activities, preferences, users, lead sources, commission preferences and templates, integrations, team notifications, view restrictions, document messages, expenses, saved filters).
- This repo at commit `44f8463`: `CLAUDE.md`, `docs/02` to `docs/09`, `STATUS.md`, `DECISIONS.md`, every page and component, migrations `0001` to `0006`, `public/brand/`.
- The live build at https://listapps-rose.vercel.app and a read-only query of `listapps-development`.
- Past chats on ListApps, Openly, ListVault, Curb, Pulse, Trakkt, Echo, OHDibs, Rejig.ai, the October 21 Openly prototype, and Joseph's December 16 voice notes (section 3).
- Google's Gmail scope list (for email sending, 8.4).

---

## 2. What is wrong in the current build

1. **Pulse and Trakkt never appear in the app switcher.** In migration `0002` and in `listapps-development` today, Openly, ListVault and Curb are `available` and Pulse and Trakkt are `coming_soon`. `getShellView` keeps only `available`. Stash has no row. Fix: 8.1 (needs approval).
2. **No home after sign-in.** `DEFAULT_AFTER_SIGN_IN` is `/trakkt` (`lib/auth/routes.ts`; fallbacks in `lib/auth/actions.ts` lines 123 and 163) and the header logo links to `/trakkt`. Fix: 6.5.
3. **Public home page is a stub** (`app/page.tsx`) that promises "calling". There is no dialer. Fix: 6.1.
4. **Trakkt and Pulse share one menu** (`components/apps/crm-nav.tsx`), so Contacts appears under Trakkt. Fix: 5.2.
5. **The app switcher is text only.** The approved icons and colors in `public/brand/` are unused. Fix: 5.1.
6. **Placeholder pages** ("Placeholder. Not built yet.") open for anyone, entitled or not. Fix: 6.15.
7. **App colors are not tokens**, so they cannot be used without hardcoding. Fix: 4.
8. **Inter is never loaded.** Fix: 4.
9. **Sign-in has no brand** and Google is not the first choice. Fix: 6.4.
10. **Accessibility:** white text on the 600 shade fails for Openly, Trakkt, ListVault and Stash. Fix: the ink rule in 4.
11. **Dark mode turns on by itself** with no design behind it. Fix: 4 (removed; Decision D-UX-4).
12. **Trakkt has only a list,** without a stage board or tags. Fix: 6.7.
13. **A deal's people have free-text roles** (`transaction_contacts.role` is plain text: client, co_client, co_op_agent...). There is no Buyer or Seller role, nothing guarantees a deal has a client, and buyer and seller names have to be retyped into custom fields, the exact Sisu problem Joseph wants gone. Fix: 8.2.
14. **Settings belong to one account with no rule for who controls them.** `custom_fields`, `forms`, `pipeline_stages`, `task_templates` and the rest are keyed by `account_id` only. Nothing says whether a brokerage, a team or an agent decides, and agents cannot keep personal preferences. Fix: 8.3.
15. **Email can only be stored, not sent as the agent.** `email_messages` has no sending identity, and the mailer is a single provider stub. Fix: 8.4.

---

## 3. Joseph's decisions on December 16, 2026 (record each in DECISIONS.md as APPROVED by Joseph, voice session, this date)

- **D-UX-0 Build order.** Focus on Pulse, Trakkt, ListVault and Reach as the biggest apps. Pulse comes first, then deals in Trakkt. Openly moves later (the pre-January office deadline will likely be missed). Update CLAUDE.md section 12b to: Core, Pulse, Trakkt (with Sign Desk), Core listings, ListVault (with the designer), Reach, Openly, Curb, Ops and Stash, Atlas.
- **D-UX-1 Every app has its own menu bar** under the main header, in a lighter shade of the app's color, so you always know which app you are in (5.2).
- **D-UX-2 Sign Desk lives inside Trakkt** as a menu item: send documents for digital signature with signers verified by a code to their phone (Twilio). Its own spec comes from Joseph's Sign Desk work; this brief only reserves its place (8.5).
- **D-UX-3 Everything is customizable, and the payer controls it.** Whoever pays for the app at the highest level (brokerage, team or independent team) and that account's admins control the process and settings for everyone under them. Agents can set their own preferences for their deal flow where the owner allows it. The Daley Group runs as its own independent team, not under a brokerage (8.3).
- **D-UX-5 Every deal must have at least one contact,** chosen from Pulse or created right inside the new-deal flow. Deals can have many contacts, each with a role (Buyer, Seller and so on). The same person can be the buyer on one deal and the seller on another (8.2).
- **D-UX-6 Listings and contacts connect.** A ListVault listing can be assigned to a contact (which creates or links the seller deal), and a deal can link to a listing (8.2).
- **D-UX-7 Email goes out as the agent.** Agents verify their Google or email account so mail sends as them and replies go back to them. Build it so the email tool can be swapped (8.4).
- **D-UX-8 ListVault gets a Canva-style template designer next.** Templates are auto-filled from listing data. Templates are grouped into libraries (for example Standard and Luxury); a listing uses one library, and agents can build and apply their own. This replaces the earlier "fixed templates only, editor later" decision. Compliance checking stays deferred (8.6).
- **D-UX-9 One design system for everything** (colors, fonts, logo package, hover states) saved to the ListApps Brain and handed to Claude Code exactly (section 4).

## 3b. Joseph's review of v2, December 16, 2026 evening (record as APPROVED by Joseph, same date; these win where they differ from section 6)

**Deal page (`TrakktDeal.dc.html`, section 6.8)**
- **D-UX-20 Key dates is the big panel** at the top of the right column, and every date on the transaction fills it (contract, earnest money, inspection, inspection period end, repair request, appraisal, loan commitment, closing, possession, plus custom date fields).
- **D-UX-21 Due-date urgency colors everywhere a key date or task due date appears, except reports.** Today: solid red `#b91c1c` with white text and a pulsing ring (box-shadow animation; with `prefers-reduced-motion` a solid 2 px outline, no animation). Tomorrow: `#ffedd5` fill, `#9a3412` text, `#fdba74` border. Within the next 7 days: `#fef3c7` fill, `#854d0e` text, `#fde68a` border. Late: `#fef2f2` fill, `#b91c1c` text, says "Late". Later: plain text. One component `<DueChip date=...>` computes the state from the account's time zone; reports render plain dates. The exact CSS is the `/*DUECSS*/` block in the screens and the "Due dates" section of `DesignSystem.dc.html`.
- **D-UX-22 People on this deal** sits in the right column under Key dates, styled like Sign Desk rows. Click a person to open an inline editor: change their role, "Make primary buyer" (buyer file) or "Make primary seller" (seller file), Save, Remove from deal. "+ Add a person" at the top. Exactly one primary per side (unique partial index in proposal 005: `is_primary` true at most once per deal and side).
- **D-UX-23 Tasks take the main column top spot** (where People was), grouped by task list, with the same due chips, and a header that reads "12 of 31 done · 19 open · 1 late" with a progress bar.
- **D-UX-24 Linked listing box** in the right column: paste an MLS number, MLS link or Zillow link to link the deal to a listing. Rule from CLAUDE.md data tiers: **no scraping of Zillow, Realtor.com or any portal.** An MLS number or MLS link pulls details only through a licensed feed (Milestone 2 listings / RESO Web API when approved); a portal link is stored as a link only. Until a feed exists, the box saves the reference and builds outbound links ("Open in MLS", "Zillow", "Realtor.com") from the address.
- **D-UX-25 "This deal in your other apps" box** under Linked listing: one small card per app the account has, each with one status line and one action. Curb (visits, leads, "Copy my share link"), ListVault (collection and pieces ready, "Open marketing"), Openly ("Schedule an open house"), Reach (which campaigns the deal's people are in, "See campaigns"). Cards for apps not on the account do not show. Each card reads from that app's service in `lib/services/`; no cross-app tables.

**Deals board (`TrakktDeals.dc.html`)**
- **D-UX-26 Every deal card shows tasks done against total** ("14 of 18 done") with a thin progress bar, like Sisu's "47 out of 85", plus the next due chip.

**New deal (`NewDeal.dc.html`)**
- **D-UX-27 When the role is Seller, offer the addresses already on each seller's Pulse profile** first (Seller A and Seller B may each have one), then "Pick a ListVault listing", then "Type a different address" (which also saves to that seller's profile). "+ Add another seller" in the dialog.

**Pulse contact (`PulseContact.dc.html`, replaces 6.10's layout)**
- **D-UX-28 Lean into the Follow Up Boss contact layout, without copying it.** Left: stage, source, assigned agent, lender and price range as dropdowns; tags; contact info; editable custom fields with a pencil per row. Center: composer tabs (Note, Email, Text, Call, Appointment) over the timeline. Right: Tasks (+ Add task with a task type: Call, Text, Email, Follow up, Showing, Closing, account-editable; quick follow-up buttons Tomorrow, In 3 days, In 1 week, In 2 weeks), Action plans ("+ Add action plan", current step and next send, Pause), Deals with the person's role on each, Collaborators, Website activity.
- **D-UX-29 Collaborators per contact:** referring agent, lender, TC, processor and any account-defined role. Each collaborator has an "update me" setting; when a note is saved on a contact whose collaborator wants updates, show the prompt "Send this update to [name]?" with "Yes, email them" (opens the email composer with the note, sending as the agent per 8.4) and "Not this time". Never sends on its own.
- **D-UX-30 AgentFire widget** is a placeholder card ("Connect AgentFire") until we know what AgentFire's API offers; Joseph may need to talk to their team. Do not build an integration yet.

**ListVault**
- **D-UX-31 "Libraries" are now called "Collections"** everywhere (menu tab, screen, buttons). The designer must not look like Canva: no left icon rail of element categories, no purple, no Canva wording. The comp uses a top bar with a **Collection switcher** (the badge is a dropdown to move the template to another collection), a "Fill with" listing picker, a left filmstrip of pieces in the collection, a dotted-grid canvas, a right Inspector (Selected, Layers, Page), and a **bottom zoom bar**: minus, slider 10 to 400 percent, plus, percent readout, Fit to screen, Actual size, page count, bleed toggle.
- The ListVault coming-soon page (`ComingSoon.dc.html`) is the outward page for people without access.

**Curb**
- **D-UX-32 A Curb page per listing, Linktree style, fully customizable:** the agent's own site link first, then Zillow, Realtor.com, Redfin, RE/MAX and other portal links (entered or built from the address; never scraped), photos from ListVault, a lead form. Address pattern `listapps.co/{team-or-brokerage}/{agent}/{listing-slug}`.
- **D-UX-33 Whoever shares gets the lead.** Every person who can see the listing gets a personal share link (`?s={share_code}` or `/{agent}` segment). A lead from that link goes into the sharer's Pulse with source "Curb: [listing]" and the sharer credited, whether that is Joseph, a team member or an admin. No share code: lead goes to the listing agent. See proposal 009.

**Accessibility**
- **D-UX-34 Bigger contrast for small text.** Muted text is now `#4a5060` (about 8:1 on white), updated in `tokens.css` as `--la-color-ink-muted`. Settings group headings (Deal flow, Data, Automation, Documents, Money and access) are 12 px, weight 800, near-black `#141517`, with a rule above, so they never read as menu items. Joseph has said small gray text is hard for him to read: when in doubt, go darker.
- **D-UX-35 Every app has the same five controls** in its own color: Primary (filled with the app's ink 700 so white text passes), Soft (tint 50, border 200), Hover (hover 100), Active tab (tint 50 with a 3 px app-color underline), Disabled (50 percent opacity). Shown per app on the Design system page.

**Later:** phone layouts, iOS and Android apps (after the web screens ship).

---

## 4. Foundation (do first)

All files are in `docs/design/design-system/`.

- **Tokens:** replace `app/tokens.css` with `tokens.css`. Every existing name is kept; values for surfaces and status colors are unchanged.
- **Tailwind theme:** add `theme.css` and make `app/globals.css` import `tailwindcss`, `./tokens.css`, `./theme.css` in that order. This gives `bg-app-tint`, `text-app-ink`, `border-app-border`, `bg-app-hover`, `stroke-app-icon`, role badge colors, the `.app-menu` bar, the focus ring and `.lv-shine`.
- **App scoping:** every app layout wraps its content in `<div data-app="<slug>">`; platform pages use `data-app="home"` or `"settings"`. One attribute recolors the whole app.
- **Ink rule:** text and filled buttons use the app's ink (700) shade; the 600 icon shade is for icons and lines only.
- **Font:** load Inter with `next/font/google` (400 to 800, `variable: "--font-inter"`) in `app/layout.tsx`.
- **Logos:** copy `logos/*.svg` to `public/brand/`, `logos/png/listapps-app-icon-32.png` to `app/icon.png`, `listapps-app-icon-180.png` to `app/apple-icon.png`. Replace the inline SVG in `components/brand/logo.tsx` with the same mark (it is already identical) and keep it token-driven.
- **App registry:** copy `app-registry.ts` to `lib/apps/registry.ts` and build `<AppIcon slug size>` (chip in tint, border in border, stroke in icon; ListVault gets `.lv-shine`). Every list of apps (switcher, Home, coming-soon, marketing grid, pricing, `/apps/[slug]`, menu bars) reads the registry. Tests: every registry slug has all five tokens; every slug has an SVG in `public/brand/apps/`.

---

## 5. Shell

### 5.1 Header and app switcher

- 60 px, white, bottom border. Left: logo mark (to `/home`), divider, current app chip plus name (to that app's home; platform pages show a Home or Settings chip in brand blue), organization pill with the current account name (a label until account switching exists).
- Right: search (only once global search exists; do not ship a dead box), app launcher (3 by 3 dots, 44 px; tinted with the current app's tint when open), notifications (only once they exist), avatar (to `/settings`).
- Switcher panel (`<details>` so it works without JavaScript): 340 px, three columns of tiles (chip and name). The current app's tile uses its tint; hover uses its hover shade; coming-soon tiles at 70 percent opacity with no link; footer link "All apps and home". Full-width sheet on phones.
- Show `coming_soon` apps dimmed, not hidden; only `hidden` is hidden. An `available` app the person is not entitled to opens the "Add to my account" screen.
- Impersonation and test-user banners stay pinned above the header.

### 5.2 App menu bar (every app)

- Delete `CrmNav`. Build `<AppMenu slug>` from the registry's `menu` items, rendered as `<nav class="app-menu">` under the header.
- Background app tint, bottom border app border, tabs in soft ink, hover in the app's hover shade, the active tab in app ink weight 700 with a 3 px underline in the app icon shade (`aria-current="page"`).
- Only show items whose page exists. Trakkt today: Dashboard, Deals, Tasks. Then Documents, Sign Desk, Vendors, Reports as they ship.
- **Customize** sits at the far right of every menu bar, shown only to people who may change that app's settings (8.3). It opens that app's settings at the section matching the current page (Deals opens Stages, Tasks opens Task lists, and so on).
- Pulse: Contacts, Pipeline, Tasks, Smart lists, Imports (as built). ListVault: Listings, Libraries, Templates, Designer, Brand kit, Assets. Reach: Campaigns, Drips, Templates, Reports. Openly: Opportunities, My shifts, Posted by me, Office report.

---

## 6. Screens

### 6.1 Public home `/`
Route group `app/(marketing)/` with its own public header and footer. Sections and copy exactly as `Main.dc.html`: header; hero ("Enter the listing once. Every app already knows it."); proof strip; apps grid (3 columns, registry plus status badges); "How one listing moves" six steps; Openly band; three promises; offices and agents panels; demo band and footer. Keep `noindex` until Decision D-UX-15. Because of D-UX-0, keep Openly's band but swap the hero's first app card and the apps grid order to Pulse, Trakkt, ListVault, Reach first.

### 6.2 Pricing `/pricing`
As `Pricing.dc.html`. Every `[PRICE]` and `[CAP]` renders "Contact us" until Decision D-UX-11. Never ship a bracket.

### 6.3 App pages `/apps/[slug]`
`AppOpenly.dc.html` is the template. Build the template now; publish pages for Pulse, Trakkt and ListVault first (content approved by Joseph), Openly later.

### 6.4 Sign in
As `SignIn.dc.html`: Google first, then email and password, invitation-only note; blue brand panel with the nine app chips (hidden under 768 px). Keep every behavior in `sign-in-form.tsx`. Same logo and panel on forgot, reset and invite pages.

### 6.5 Home `/home`
As `Launchpad.dc.html`. Set `DEFAULT_AFTER_SIGN_IN = "/home"` and both fallbacks; update `routes.test.ts`; logo links to `/home`. Today cards only for entitled apps with real data (Trakkt tasks due today, Pulse contacts added this week, Trakkt closings this week; Openly later). Your apps grid with Open, Add to my account or Coming soon. "Listings waiting on something" from listing `waiting_on` flags, hidden until listings exist. All reads go through `lib/services/` as the signed-in person.

### 6.6 Phone
As `MobileHome.dc.html`: header with mark and page name, today cards two across, apps three across, bottom bar (Home, Tasks, Add, Apps) on Home and app home screens. Every control at least 44 px.

### 6.7 Trakkt deals `/trakkt`
As `TrakktDeals.dc.html`: title, count and volume; Board or List (`?layout=`, board default on desktop, list on phones); Filters (when saved filters exist); "+ New deal" in Trakkt ink; view chips. **Board columns come from `pipeline_stages` in `sort_order`, never hardcoded** (the Sisu import has 19). Columns scroll sideways inside their own box. Cards: side and key date, client name (from people, 8.2), short address, tag chips (colors from `transaction_tags.color`), price, task line in danger color when anything is late. Which fields show on a card follows the account's board card field setting (8.3), like Sisu's Transaction Board Fields.

### 6.8 Deal `/trakkt/[id]`
As `TrakktDeal.dc.html`:
- Breadcrumb, address title, price, close date, tags; actions Email (8.4), Send for signature (Sign Desk, hidden until built), and the next-stage button in Trakkt ink.
- Stage stepper from `pipeline_stages` (only the stages that apply to this deal's side).
- **People on this deal:** every contact with avatar, name (links to Pulse), phone or company, role badge from the role's color token, Primary marker. "+ Add a person" opens a search of Pulse contacts with "Create a new contact" and a role picker.
- **Forms** as tabs (the account's `forms` in order), fields from `form_fields`. Standard people fields (Buyer names, Seller names, Lender, Attorney and so on) fill from the people list and are read-only here.
- **Tasks** grouped by task list, checkbox, assignee role, due label (late in danger).
- Right column: Key dates, Sign Desk envelopes (hidden until built), Linked listing.

### 6.9 New deal (dialog)
As `NewDeal.dc.html`. Step 1 "Who is this deal for?" is required: search Pulse contacts or "+ Create a new contact in Pulse" (inline form: first name, last name, mobile, email; saved to Pulse in the same transaction). Step 2 their role (client roles only). Step 3 starting stage. Step 4 property, optional (pick a ListVault listing or type an address). "Create deal" stays disabled until a contact and role are set. Also reachable from a contact page ("+ New deal" prefills the contact).

### 6.10 Pulse contact `/pulse/[id]`
As `PulseContact.dc.html`: Pulse menu bar; left card with avatar, name, stage badge, owner, contact details, relationships, actions (Email, Text when Reach texting exists, "+ New deal"); right "Deals in Trakkt" listing every deal with this person's role on it, then activity. A contact can never be deleted (already enforced in the database).

### 6.11 Customize (every app's settings)
As `Customize.dc.html`, at `/<app>/settings/<section>`. Left: the app's setting sections. For Trakkt, grouped like this (built in this order, each only when its table exists):
- Deal flow: Stages, Statuses, Tags, Lost reasons, Lead sources
- Data: Custom fields, Forms, Board card fields, People roles, Client portal fields
- Automation: Task lists, Email templates, Notifications, Default TC
- Documents: Folders, Document types, Sign Desk templates
- Money and access: Commission templates, Permissions and visibility, Preferences, Integrations
At the top of every section, the "Who controls these settings" panel names the paying account and shows the agent permission switches (8.3). Every row shows a "Set by" badge: ListApps standard, the controlling account's name, or Mine. Rows from above are read-only for people below the owner. Pulse, ListVault and Reach get the same layout with their own sections.

### 6.12 Email sending `/settings/email`
As `EmailSending.dc.html`: three ways to send (Google send-only, recommended; Microsoft 365; ListApps mail with your reply address), the connected identity with Send a test and Disconnect, and the promise that ListApps only sends and never reads mail. Details in 8.4.

### 6.13 ListVault libraries
As `ListVaultLibraries.dc.html`: library cards (preview strip, name, piece count, badge: Team default, In use, Team, Mine, Locked); the per-listing panel showing the listing's library with "Change library" and "Make all N pieces"; missing data never blocks a piece, it lands in Waiting on.

### 6.14 ListVault designer
As `ListVaultDesigner.dc.html`: ListVault menu bar; a top bar (template name, library badge, size, "Preview with" listing picker, Undo, Save template); left tool rail (Data, Text, Photos, Shapes, Brand, Layers); a data panel of fields to drag onto the page (listing, the 8 standard photo slots, agent and brokerage, hosting agent, required disclaimer); the page in the middle at true proportions with the selected element outlined and its data field labeled; right properties (fills from, font, size, color, overflow rule, Lock for agents, Agents may edit this text). Details in 8.6.

### 6.15 Coming soon and not on your account
As `ComingSoon.dc.html`: one `<AppUnavailable slug>` replaces every placeholder. Coming soon: badge, "<App> is on the way", job line, "What it will do for you" bullets (Joseph approves wording), "Back to home" (the "Tell me when it is ready" button only once interest can be saved). Available but not entitled: "Not on your account", "Add to my account" (until billing exists: "Ask your office admin"). Every app layout checks entitlement server side and shows this screen instead of data.

### 6.16 Openly board (later)
`OpenlyBoard.dc.html` is the target when Openly's turn comes under D-UX-0. Claims stay atomic in the database.

---

## 7. Copy rules

- No em dashes or en dashes. Times read "1 to 3 PM".
- Never the word "families".
- Never claim a dialer, calling, AI-written marketing, MLS or IDX import, or anything not built. "Coming soon" is the honest label.
- No invented numbers or testimonials in production. Sample data lives in seeds and tests only.
- Seller money is always "UP TO $X".
- Brokerage name and address are locked legal information.
- Use app and screen names exactly as in the registry; flag any new name for Joseph instead of inventing it.

---

## 8. Data and architecture changes (each needs a proposal and Joseph's approval first)

### 8.1 Proposal 004: application statuses
Pulse and Trakkt `available`; Openly, ListVault, Curb `coming_soon`; add `stash` (`coming_soon`, after Ops). Recommendation: approve.

### 8.2 Proposal 005: deal people and roles
- New table **`party_roles`**: the list of roles a person can have on a deal. Columns: account (tree-scoped like other settings), `key`, `label`, `kind` (`client` or `partner`), `side` (`buyer`, `seller`, `landlord`, `tenant`, `other`), `badge` (a role color token name), `sort_order`, `is_system`. Seeded system rows every account inherits: Buyer, Co-buyer, Seller, Co-seller, Landlord, Tenant (client kind); Buyer's agent, Listing agent, Other side TC, Lender, Closing attorney, Title company, Inspector, Appraiser, Referral agent (partner kind). Accounts can add roles and rename labels; they cannot delete system rows.
- **`transaction_contacts.role` becomes `party_role_id`** (backfill: client to Buyer or Seller by the deal's side, co_client to Co-buyer or Co-seller, co_op_agent to Buyer's agent or Listing agent, co_op_tc to Other side TC, lender, attorney as named). Keep `is_primary`; keep the unique rule per deal, person and role.
- **Every deal has at least one client-kind person.** New deals are created by one server function that inserts the deal and its first person in the same database transaction (and creates the Pulse contact first when it is new). A deferred constraint trigger checks at commit that each deal has at least one client-kind person, so the last client cannot be removed, only replaced.
- **Standard people fields** for forms, board cards and email merge fields: `{{buyer.names}}`, `{{buyer.first_names}}`, `{{seller.names}}`, `{{lender.name}}`, `{{attorney.name}}` and so on, computed from the people list, never stored twice.
- **Listings:** when Milestone 2 listings exist, `transactions.listing_id` links a deal to a listing, and "Assign to a contact" on a ListVault listing creates or links the seller-side deal with that person as Seller. Listing status stays in Core (CLAUDE.md).
- Also fold in D-015's fix that every imported contact has an owner.

### 8.3 Proposal 006: who controls settings, and personal preferences
- **Controlling account per app:** the highest account in the tree with an active subscription to that app (the entitlement resolver already walks the tree). If a brokerage pays, the brokerage controls; if a team pays, the team; an independent team controls its own. Its owners and admins, plus platform staff, may change settings. The Daley Group is set up as an independent team.
- Settings rows (`pipeline_stages`, statuses, `transaction_tags`, `custom_fields`, `forms`, `form_fields`, `task_lists`, `task_templates`, `email_templates`, `document_folders`, `document_types`, `commission_templates`, `lead_sources`, `lost_reasons`, `party_roles`, board card fields, client portal fields) are read by everyone below through the same tree-walk resolver used for themes and brand kits.
- **New table `app_config_policies`:** one row per controlling account and app, with the switches on the Customize screen: agents may add their own fields, add their own task lists, arrange their own board, change stages, edit email templates, delete deals (defaults: first three on, last three off).
- **Personal additions:** where a switch allows it, an agent's own rows live on their individual account and show as "Mine". They are added on top of the team's rows, never replacing them.
- **New table `user_preferences`** (person, app, key, value): board card fields, column order, saved filters, default view. Always the person's own.
- **Migration from Sisu:** the 13 forms, 107 custom fields, 19 stages, statuses, 21 tags, 30 task lists with 419 task templates, 56 email templates, 36 document types and folders in the December 16 Sisu export load into The Daley Group's account. Sisu's admin pages map onto the Customize sections in 6.11; "View restrictions" maps to Permissions and visibility; "Roadmap builder" and "Client portal fields" wait for the client portal decision (D-UX-13).

### 8.4 Proposal 007: sending email as the agent
- **One interface, swappable providers:** `lib/email/` exposes `send(message, identity)`. Adapters: `google` (Gmail API with the send-only scope), `microsoft` (Microsoft Graph send-mail permission), `platform` (the D-005 service, for example Resend or Postmark, sending from a verified ListApps or brokerage domain with the agent's name and `Reply-To` set to the agent). Nothing outside `lib/email/` knows which provider is used.
- **New table `sending_identities`:** person, provider, from address, display name, status (`pending`, `verified`, `needs_reconnect`, `disconnected`), verified at, and a reference to the stored token (tokens encrypted in Supabase Vault, never in a plain column, never sent to the browser). `email_messages` gains `sending_identity_id`.
- **Verification:** Google and Microsoft identities are verified by signing in. Platform identities are verified with a 6-digit code emailed to the address. A brokerage or team can verify its own domain (SPF, DKIM, DMARC) so platform mail comes from its domain.
- **Google facts that change the plan:** Gmail's send-only scope (`gmail.send`) is a *sensitive* scope, not a *restricted* one, so it needs Google's sensitive-scope verification (Google estimates 3 to 5 business days) but **not** the yearly CASA security assessment. Source: https://developers.google.com/workspace/gmail/api/auth/scopes and https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification . Reading or syncing Gmail (Reach two-way sync) still needs restricted scopes and CASA, unchanged in CLAUDE.md. Until verification is done, an unverified app is capped at 100 users and shows Google's warning screen, which is fine for The Daley Group.
- Request the send scope only when a person connects email, never at sign-in.
- Queue every send; on a token failure mark the identity `needs_reconnect`, keep the message queued and notify the person.

### 8.5 Sign Desk (placeholder only)
Reserve `/trakkt/sign-desk` and the Sign Desk panel on the deal page, hidden until built. Joseph's Sign Desk spec (signature requests, signer verification by texted code through Twilio, templates) comes separately and gets its own proposal. Do not build signature features from this brief.

### 8.6 Proposal 008: ListVault libraries and the template designer
- **Tables:** `template_libraries` (owner account or person, name, description, `locked` for brokerage-required sets, `is_default`), `templates` gain `library_id` and a `document` JSON (pages, size, bleed, and elements: text, image, shape, data field, with position, size, rotation, style, `binding` to a data field, `locked`, `agent_editable`), and the listing's marketing record gains `library_id`. Libraries follow the same control rules as 8.3: team or brokerage libraries for everyone below, personal libraries as "Mine".
- **Data fields** are the existing intake field list in the master spec (listing, 8 standard photo slots, agent, hosting agent, team, brokerage) plus `{{disclaimer.required_text}}`, which every template keeps (CLAUDE.md). Brokerage name and logo slots cannot be deleted from a template.
- **One renderer** turns the template JSON into the on-screen preview and the final PDF (print, with bleed) and PNG files, so what the agent sees is what prints. Use the stack already chosen in docs/02 (Satori and resvg for images, pdf-lib for PDF) or propose a better fit with reasons.
- **Editor:** recommend building on an open-source canvas library (Konva is MIT licensed) with ListApps' own JSON format, so templates never depend on the editor library. Text overflow rules: shrink to fit down to a minimum size, then flag in Waiting on.
- **Compliance checks are deferred** (Joseph, December 16). The required disclaimer variable and locked brokerage slots are not optional.
- Order: libraries and the template JSON with a read-only preview first, then the editor.

### 8.7 Proposal 009: Curb pages and share attribution
- `curb_pages`: one per listing (listing_id, slug, theme, sections JSON, published). `curb_links`: label, url, kind (agent_site, zillow, realtor, redfin, remax, custom), sort_order. Portal URLs are typed or built from the address, never fetched or scraped.
- `curb_shares`: page_id, member_id, share_code (unique, short). Created on first "Copy my share link".
- Leads: form posts create or match a Pulse contact owned by the sharer's member (or the listing agent without a code), with `source` and a `curb_share_id` on the activity row for credit and reporting. Visits counted per share code without storing personal data of visitors.

### 8.8 Proposal 010: deal listing reference and due states
- `transactions.listing_ref` (text: MLS number or URL) and `listing_ref_kind` until Milestone 2 `listing_id` exists. No fetching from portals.
- Due state is computed, not stored. A shared helper `dueState(date, tz)` returns late, today, tomorrow, week, later.

### 8.9 Proposal 011: Pulse task types, action plans and collaborators
- `task_types` (account-tree scoped, editable, seeded Call, Text, Email, Follow up, Showing, Closing). Tasks get `task_type_id`.
- `action_plans` and `action_plan_steps` (delay, channel, template), `contact_action_plans` (contact, plan, current step, paused). Steps send through the 8.4 email identity; texts wait on the Twilio decision.
- `contact_collaborators` (contact_id, person contact_id, role key from `party_roles` partner kind, `wants_updates` boolean).

---

## 9. Work order for STATUS.md

Add under a new heading "Design pass v2 (docs/design)". Each step keeps lint, typecheck, test and build green. Proposals (P) are paperwork only until approved.

- [ ] UX-1 Design system: tokens, theme, Inter, logos, `data-app` scoping, dark mode removed (section 4)
- [ ] UX-2 App registry and `<AppIcon>` (section 4)
- [ ] UX-3 (P) Proposal 004 application statuses
- [ ] UX-4 Header and switcher (5.1)
- [ ] UX-5 `<AppMenu>` tinted menu bars, delete `CrmNav`, Customize link placeholder for owners and admins (5.2)
- [ ] UX-6 `/home`, redirect changes, logo link (6.5, 6.6)
- [ ] UX-7 `<AppUnavailable>` and entitlement guard in every app layout (6.15)
- [ ] UX-8 Sign-in and auth layout (6.4)
- [ ] UX-9 (P) Proposal 005 deal people and roles
- [ ] UX-10 (after 005) New deal dialog, deal page people and forms, Pulse contact deals list (6.8 to 6.10)
- [ ] UX-11 Trakkt board with stages from the database and board card fields (6.7)
- [ ] UX-12 (P) Proposal 006 settings control and personal preferences
- [ ] UX-13 (after 006) Customize screens for Trakkt, starting with Stages, Custom fields, Forms, People roles, Task lists (6.11)
- [ ] UX-14 (P) Proposal 007 email sending identities
- [ ] UX-15 (after 007 and D-005) Email settings and send-from-deal (6.12)
- [ ] UX-16 (P) Proposal 008 ListVault libraries and templates
- [ ] UX-17 (after 008 and Milestone 2 listings) Libraries screen and template preview (6.13), then the designer (6.14)
- [ ] UX-18 Marketing route group, home, pricing ("Contact us"), `/apps/[slug]` template (6.1 to 6.3)
- [ ] UX-19 Phone pass on every built screen at 390 px (after the web screens; native apps later)
- [ ] UX-20 `<DueChip>` and `dueState()` used on deal key dates, tasks, board cards and Pulse tasks; plain dates in reports (D-UX-21)
- [ ] UX-21 Deal page v3 layout: tasks with progress, Key dates panel, People editor with primary per side, Linked listing, other-apps box (D-UX-20 to 25; after 005, 010)
- [ ] UX-22 Board card task progress (D-UX-26)
- [ ] UX-23 New deal seller addresses from profiles (D-UX-27)
- [ ] UX-24 (P) Proposal 011, then Pulse contact v3 layout (D-UX-28 to 30)
- [ ] UX-25 Rename ListVault libraries to collections; designer collection switcher and zoom bar (D-UX-31)
- [ ] UX-26 (P) Proposal 009, then Curb pages and share links (D-UX-32, 33)
- [ ] UX-27 Contrast pass: muted text token, settings group headings, per-app control states (D-UX-34, 35)

Show Joseph a plan before UX-4, UX-10, UX-13, UX-17 and UX-18. Add a line to the 7 AM digest with a Vercel link whenever something he can see changes.

## 10. Done means

- Each screen matches its comp at 1440 px and 390 px.
- No hardcoded colors in `app/` or `components/` outside the token files.
- Pulse and Trakkt show in the switcher (after 004).
- A deal cannot be saved without a client-kind person, and the same contact shows different roles on different deals (after 005).
- A person below the controlling account sees settings from above as read-only and can only add their own where allowed (after 006).
- Lighthouse accessibility 95 or higher on `/`, `/pricing`, `/sign-in`, `/home`, `/trakkt`, `/trakkt/[id]`.
- No control on screen that does nothing.
- Today's due chips pulse and stop pulsing with reduced motion; reports show plain dates.
- A lead from a teammate's Curb share link lands in that teammate's Pulse.
- Nothing is scraped from Zillow, Realtor.com, Redfin or any portal.

## 11. Decisions still waiting on Joseph (add as PENDING)

- **D-UX-4 Dark mode:** light only until dark is designed. Recommendation: approve (tokens.css already drops the automatic dark block).
- **D-UX-10 ListVault finish:** Rose shimmer (current pink plus the light sweep) or Silver. Both are on the Design system page. Recommendation: Rose for now; silver tokens are ready if he switches.
- **D-UX-11 Prices:** per app, office package, Pulse free contact cap (spec suggests about 2,500), Curb bundled or not. "Contact us" until then.
- **D-UX-12 Where "Book an office demo" goes:** calendar link now, form later.
- **D-UX-13 Client portal and roadmap in Trakkt version 1** (Sisu audit open question).
- **D-UX-14 Leaderboards and challenges in version 1** (Sisu audit open question).
- **D-UX-15 When the public site may be indexed by Google.** Recommendation: after the first office demo.
- **D-UX-16 Naming The Daley Group and Birmingham on the public site.** Recommendation: yes.
- **D-UX-17 Domains:** marketing at `listapps.co`, app at `app.listapps.co`. Recommendation: yes.
- **D-UX-18 Real listing photos** for the hero and samples, with the seller's permission, or illustrations.
- **D-UX-19 Email:** confirm Google as the recommended option and pick the platform fallback provider (D-005, Resend recommended).
- **D-UX-36 Curb address shape:** `listapps.co/{team}/{agent}/{listing}` or a shorter `listapps.co/l/{code}`. Recommendation: the long one for SEO with the short one as a redirect.
- **D-UX-37 AgentFire:** what the widget should show, and whether Joseph contacts their team about an API.
- **D-UX-38 Follow Up Boss screenshots:** Joseph planned to send them for a closer pass on Pulse; the comp is built from the FUB layout he described.
- Plus the open items already in DECISIONS.md (D-005, D-007, D-013, D-015, D-017).
