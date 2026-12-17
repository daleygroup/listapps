# Follow Up Boss as The Daley Group uses it (what Pulse must cover)

Looked at read-only in Joseph's Follow Up Boss account on 2026-12-16 at his request ("go log on to Follow Up Boss in Chrome and take a look at everything that we use it for"). Nothing was changed there. Counts are what the screens showed that night. People's names and contact details are left out on purpose (public repo); team members are named by role.

## 1. Lists (the left rail on People)

Follow Up Boss groups saved lists into named folders ("collections"). The team uses four folders plus about 30 loose lists.

- **Lead Generation folder, numbered as a daily call order:** 1 New: not contacted (320). 1.5 Leads that need a stage (320). 2 New: attempted contact. 3 Active in A, B, C and D (321). 4 to 7: A Hot, B Warm, C Watch and D Over 180 days, each "needs a call" (11, 24, 3, 25). 8 to 10: the full Hot, Warm and Watch lists. 11 Closed and past clients (257). 12 Past clients and sphere, quarterly touch (503). 13 Agent referral network (135). 14 Old leads with no stage, free to claim. 15 to 17: birthday, home anniversary and wedding anniversary in the next 7 days. Also a cleaned contacts list and stale leads.
- **Marketing Lists folder:** marketing list (751), agent referral network, Birmingham agents (587), past clients (265), mailing list with good addresses (352), all contacts with email (708), event invite list (222), and a do-not-contact list (50).
- **Updates Required folder (data clean-up):** missing birthday (about 1,000), missing email (475), missing mailing address (about 2,000), agent clean-up (106).
- **Loose lists:** contacts that still need to go to the website lead system, under contract (7), clean-up (about 8,000), past clients who need a CMA (261), Homebot set-up (326), event registration and attendance lists, "call today", interested buyers for one listing, leads inactive 14 days, leads with no buyer or seller tag (63), website leads not assigned (46).

**What Pulse needs:** saved lists in folders, each list a filter on any field (stage, tag, source, owner, dates, custom fields, "next 7 days" date windows, "missing" a field, last contact age), with live counts, user-defined order and numbering, shared or private. This is D-LIST "Beats".

## 2. People list

Columns offered: name, phone, email, address, last communication (with the message preview and direction), price, agent, last activity, created, pond, last email, last text, last visit, stage. There is a column chooser, a filter panel, an Everyone or one-agent switch, and bulk actions (email, assign, tag, delete, export).

## 3. Person page

- **Left:** name, last communication, phone, email, address; relationships; background; financing (lender, status); details (stage, assigned agent, source, price, timeframe, tags).
- **Middle:** note, email, text and log-call composer; an AI "smart summary"; a timeline with filters (all, email, text, calls, notes, and so on).
- **Right:** tasks, outside widgets (website HUB, Homebot), action plans, activity, collaborators, appointments, files, deals, automations.

## 4. Stages (29)

Under contract, Submitting offers, Active listing, Listing agreement, Showing homes, Met with customer, Appointment set, Spoke with customer (106), Unresponsive, Lead (6,739), Attempted contact, A Hot 0 to 30 days out (18), A Commercial buyer hot (5), B Warm 30 to 90 days (42), C Watch 90 to 180 days (5), D Over 180 days (36), Active listings, Pending (8), Closed (282), Nurture, Recruit (8), Sphere (398), Sphere out of city (24), Vendor or referral partner (187), Agents (861), People we have met (277), Processing data, Archive or not interested (533), Trash (491).

Stages mix three things: lead temperature (A to D), deal progress, and relationship type (sphere, agent, vendor). Pulse keeps stages fully customer-defined (no hardcoded names).

## 5. Custom fields (54)

Family and dates (birthday 623, home anniversary 217, wedding anniversary, spouse name, birthday and email, kids 1 to 5 names and birthdays, legal and middle name, marital status); work (company 1,001, work address, work email 2,258, website, country, languages, phone notes); lending (lender lead status, loan program, both dropdowns); closing (closing date, seller close date, closing time, closing location, date of last sale, last CMA sent); Homebot (likely-to-move score, client links and IDs, digest link); links to the Sisu buyer and seller records; sync markers; event fields (pie flavor, a yearly dropdown). Field types used: text, date, dropdown.

## 6. Tags (428)

Used for events by year and quarter, Homebot status, closed year, buyer or seller, listing year, newsletters and sync triggers.

## 7. Lead flow (where leads come from)

Realtor.com, Homes.com, HomeLight (separate buyer and seller flows with advanced rules), the team website (about 710 leads, through the website lead system's API), and Compass (no auto-response set up). Each flow sets the assigned agent (default Joseph), an optional lender, auto outreach, and the automation that starts.

**Groups:** buyer leads, seller leads and online leads (first to claim, agents), lenders (round robin).
**Ponds (13):** referral program leads, internet leads, affiliates and vendors, agent database, a dialer list, investors, open house, stale or not interested, orphan buyers and sellers, per-agent ponds, KW.
**Team:** 3 users (owner, admin for closings, agent). Settings: agents may pause their own leads, export permission per user.

## 8. Follow-up engine

- **Action plans:** 64 in 13 folders (CINC, agents, a partner brokerage, client events, investors, open house, Homebot, FSBO, market report, expireds, integrations).
- **Automations:** about 117 (55 own plus 62 migrated from action plans). They trigger on stage change, tag added, lead created and appointment set. Examples:
  - Stage to Closed: update tags and add a note on how to close the file (ran 131 times).
  - A to D stage: send to the website lead system.
  - Agent tag: move to the Agent stage and the agent pond.
  - Sphere stage: add a sphere tag.
  - Closed plus home anniversary: set up Homebot.
  - Appointment set: notify the admin for paperwork.
  - New website lead.
  - Investor form to an action plan.
  - Event registration emails.
  - FSBO and expired plans.
  - "Contract to close".
- **Templates:** 217 email templates in 18 folders and 63 text templates in 13 folders (lead-flow first texts, events, referral network, lenders, 36-touch plan, ShowingTime).

## 9. Inbox, tasks, calendar, appointments

- **Inbox:** shared inboxes per phone line (my inbox, main office line, an old agent number, ShowingTime, sign-call lines per agent), each with inbox, assigned, drafts, sent and closed.
- **Tasks:** today, overdue (562) and future (84). Task types seen: call or no answer, text, follow up, create MLS search.
- **Appointment types:** showing, buyer consultation, listing, closing.
- **Appointment outcomes:** no show, working with buyers, listing obtained, offer made.

## 10. Deals

Pipelines: Sisu Buyers, Sisu Sellers, Recruiting, Referrals. Buyer stages: pipeline, appointment set, appointment met, signed, first showing, offer, pending, closed. Each deal card shows price, commission, people and projected close date. Trakkt replaces this.

## 11. Dashboard and reports

- **Dashboard:** new leads, unactioned leads, contact attempts, speed to action, appointments next 30 days, tasks, deals next 30 days, recent activity (opened email, saved search).
- **Reports:** agent activity, calls, call logs, texts, appointments, deals, agent goals.

## 12. Gaps against the Pulse plan (added as P34 to P44 in PLAN-PULSE-TRAKKT.md)

Folders of saved lists with date-window filters, ponds, lead groups (first to claim and round robin), lead flow per source, an automations engine (stage, tag, new lead and appointment triggers), action plans (drips plus tasks), template folders, appointments with types and outcomes, shared phone-line inboxes, a do-not-contact flag, data clean-up lists, and per-user export permission.
