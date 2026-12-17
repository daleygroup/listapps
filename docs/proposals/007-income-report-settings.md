# Proposal 007: Pending income report and the settings behind it (Trakkt T19)

**Status:** APPROVED by Joseph 2026-12-16 (D-022). Migration `0010_income_settings`.
**Written:** 2026-12-16, live session
**Scope:** one small new table for each account's income settings. Nothing dropped or renamed.

---

## Part 1: What the plan asks for

From `docs/PLAN-PULSE-TRAKKT.md` (T19, from the AI Brain spec doc 02, Reporting):
- A pending report: scheduled closings and commission by month.
- Listing income = list price x (listing % minus buyer agent fee).
- Buyer income defaults to 2.75%.

## Part 2: What the data looks like today (development database, checked 2026-12-16)

- Most imported deals already carry a GCI from Sisu (for example 28 of 31 closed buyer deals). The `commission_rate` column is empty on every deal.
- Your forms already have **LAC %** (listing commission, filled on 26 deals) and **BAC %** (buyer agent commission, filled on 36 deals) as custom fields.
- Only a few open deals have an expected close date (pending: 4 of 4; live and signed listings: 0 of 7). The report will only be as good as those dates.

## Part 3: The design, in business terms

### Report (Reporting > Pending income)
- One row per month, from this month forward, by **expected close date** (closed deals by closed date, for a look back).
- For each month: number of closings, volume, **GCI**, and **what the team keeps** (GCI minus agent, brokerage, royalty and referral lines on the deal's commission tab).
- Click a month to see its deals.

### Where each deal's GCI comes from, in this order
1. The GCI typed on the deal, if any.
2. Otherwise an **estimate**, clearly marked "est.":
   - **Listing:** price x (listing % minus buyer agent %), using the deal's LAC % and BAC %.
   - **Buyer:** price x the deal's BAC %, or the account's **default buyer %** (2.75% for The Daley Group) when the deal has none.
   - Price is the sale price, else the list price.

### Settings (Admin > Income settings), per account, all editable
- **Default buyer %**: starts at 2.75% for The Daley Group, blank for everyone else.
- **Which custom field holds the listing %** and **which holds the buyer agent %**: picked from your own custom fields (LAC % and BAC % for you). Nothing is hardcoded, so another team can point at its own fields.
- Settings flow down: a team without its own uses its brokerage's (the same rule as D-020, if approved).

## Part 4: Questions for Joseph

1. **Approve the report and the settings?** Recommendation: yes.
2. **Team keeps:** should it subtract only lines marked paid, or every line on the commission tab? Recommendation: every line, because it is a forecast.
3. **Listing with no BAC %:** treat the buyer agent fee as 0, or use the default buyer %? Recommendation: use the default buyer % (most listings pay a buyer agent), marked "est.".

## Part 5: Technical detail (migration written only after approval)

- New table `income_settings`: id, account_id (unique), account_path, default_buyer_percent numeric(7,4) null, listing_percent_field text null, buyer_percent_field text null (both are `custom_fields.field_key` values of that account), timestamps. RLS like other setup tables: read by the account and those above it plus owner/superadmin/support staff; write needs `trakkt.configure`. Audit trigger. No deletes.
- Seed: The Daley Group row with 2.75, `lac`, `bac` is inserted by a one-off data step that looks the account up by its slug from the seed file, never by a name in the migration.
- The estimate is a pure function (`lib/income.ts`) with unit tests; the report reads as the signed-in person so RLS applies.
- Down migration drops the table.
