# DaleyOS CRM design specification (v1.0), reference for Pulse and the ListApps look

Supplied by Joseph on 2026-12-16 as a PDF export from Base44 ("DaleyOS _ Base44.pdf"), with the note: "for PULSE and possible full site branding. Of course, colors will change and functionality will change per applet." Reference product: Follow Up Boss. Base44 screens are design reference only (export Section 11.1); nothing is migrated from Base44.

## Principles
- Structure over decoration: alignment, dividers and weight. No gradients, no shadows on content, no pill buttons.
- Dense but breathable: tables at 14px with 16px row padding.
- Color is a signal: grey by default, blue = interactive, red = the primary commitment, status hues only for state.
- One primary (red) action per view. Everything else is a link, icon or outline.
- Navigation is two-tier: dark module bar (Tier 1), white tab strip for the module's views (Tier 2), filter rail on People only (Tier 3).
- Records read left to right: identity (who), activity (what happened), widgets (what is next).

## Layout
- Tier 1: dark 56px bar, modules People, Inbox, Tasks, Calendar, Deals, Reporting, Admin. Global search right, then utility icons and avatar.
- Tier 2: white 48px strip, active tab = 2px blue underline.
- Tier 3: 256px filter rail on People: saved filters in collections, live counts, selected = blue wash.
- Person record: 280px identity column, fluid centre (composer + timeline), 320px widget rail (tasks, files, deals, automations, collaborators), 16px gutters.

## Module tabs
- People: All People, collections of saved lead filters (13 in FUB), Manage.
- Inbox: All, Email, Text, Calls, Voicemail, Starred.
- Tasks: Today, Overdue, Future (with counts; overdue grouped by date).
- Calendar: Day, Week, Month, agenda rail.
- Deals: record types as tabs (Sellers, Buyers, Recruiting, Referrals); Kanban by stage with count and dollar total per column.
- Reporting: Overview, Agent Activity, Properties, Lead Sources, Calls, Texts, Batch Emails, Marketing.
- Admin: Overview, Lead Flow, Groups, Team, Action Plans, Automations, Ponds, Email Templates, Text Templates.

## Tokens (now in app/tokens.css)
- Chrome: nav #3A4854, nav-active #2D3940, nav field focus #212A31.
- Brand/primary: #B40101, pressed #900101.
- Links: #2563EB, hover #1D4ED8, wash #EFF6FF, info #3B82F6.
- Neutrals: canvas #F9FAFB, surface #FFFFFF, border #E5E7EB, border-strong #D1D5DB, text #111827 / #4B5563 / #6B7280 / #9CA3AF.
- Status: success #22C55E, warning #F59E0B, danger #EF4444, neutral #6B7280.
- Type: Inter. Page title 24/600, section 16/600, body and table 14/400, table header 12/500 uppercase, card label 11/600 uppercase, KPI 28/600, meta 12/400.
- Spacing 4px base (4, 8, 12, 16, 24, 32, 48). Radius 4 chips, 6 controls, 8 cards, full for avatars. Depth by 1px borders; only modals get a shadow.

## Components
Primary nav item, secondary tab, filter rail item with count, data table, KPI card (label, figure, delta, sparkline), status badge (tinted, no border), primary button (red, 32px), inline link action (blue text), form field (32px, 6px radius), avatar (initials fallback), three-column record, empty state (icon, message, one action).
