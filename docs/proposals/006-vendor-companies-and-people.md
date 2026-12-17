# Proposal 006: Vendor companies (offices) with their people, applied to a deal in one step

**Status:** APPROVED by Joseph 2026-12-16 (D-021). Migration `0009_vendor_companies`.
**Written:** 2026-12-16, from Joseph's voice instructions in the live session
**Scope:** one new table, new columns on `vendors` and `transaction_vendors`. Nothing dropped or renamed. Existing vendor rows are kept as they are until Joseph confirms how to group them.

---

## Part 1: What Joseph asked for (2026-12-16, voice)

- Every deal has several vendors: lender (unless cash), title, loan processor, closing coordinator, closing attorney, pre-closer, home inspector, homeowner's insurance, and more. Vendors must be fully custom.
- Each person needs: name, title or role, company, email, phone, direct line, fax if any.
- People who work at the same office share its address, office phone and fax. Those should come from the office automatically, not be typed for each person.
- So: a **company database** (each office) and the **people who work there**.
- Example, Reli Pelham: Kenneth St. John (closing attorney), Maci Gardner (closing coordinator) and Bo Ellison (pre-closer) share one address, phone and fax.
- **Choosing "closing with Reli Pelham" on a deal should add its closing attorney, closing coordinator and pre-closer automatically.**

## Part 2: The design, in business terms

### Companies (offices)
- A company is one office: "Reli Pelham", "South Oak Title Rocky Ridge", "Cahaba Mortgage Group".
- It holds: name, type (title, lender, inspection, insurance... free text, your own words), address, office phone, fax, website, notes.
- Two offices of the same company are two entries, because they have different addresses and staff. Example: Reli Pelham and Reli Grandview.

### People
- Each person belongs to a company, or stands alone (for example an independent inspector).
- Each person has: name, title or role on a deal (closing attorney, closing coordinator, pre-closer, loan officer, processor...), email, direct line, mobile, and their own fax if different.
- Address, office phone and fax show from the company unless the person has their own.
- A checkbox on each person: **"Add automatically when this office is on a deal."**

### Teams inside an office (added after Joseph's follow-up, 2026-12-16)
- A bank office can have several loan officers, each with their own loan assistant and loan processor.
- Each person can be linked to the person they **work with**. Example: a loan assistant and a loan processor are linked to their loan officer.
- **Pick the loan officer on a deal, and their assistant and processor come too** (shown pre-ticked).
- So there are two ways to add people: by office (title and closing offices, where the whole office works the file) or by lead person (lenders, where each loan officer has their own team).

### Role sets by vendor type
Each vendor type gets its own starting list of roles. These are suggestions only; every account can add, rename or remove roles (the Sisu way).
- **Lender:** loan officer, loan assistant, loan processor, underwriter, closer.
- **Title or closing office:** closing attorney, closing coordinator, pre-closer, title processor, escrow officer.
- **Home inspector, termite, home warranty, insurance, roofing, fencing and other trades:** representative, scheduler, coordinator, customer service, office line.
- **Appraiser, surveyor, photographer, builder:** representative, scheduler, office line.

### On a deal
- **"Add office":** pick Reli Pelham, and every person marked "add automatically" joins the deal with their role. You can remove anyone afterward.
- **"Add person":** add one person on their own, as today.
- The deal shows each vendor with role, direct line, email, and the office phone and fax.

### Who sees vendors
- Same as today: the team that adds them, and the levels above. If D-020 is approved and vendors are included, a brokerage's preferred offices show to every team below it.

## Part 3: Your 48 imported vendors

- Sisu exported each vendor as one person, with the office in the name ("Reli - Pelham - Bo Ellison") and a one-letter type code with no description.
- Several rows are the same office: for example "Reli Pelham", "Reli - Pelham - Bo Ellison", "Reli - Pelham - Kenneth St. John" and "Reli Title - Pelham" all share 205-262-2467.
- **Recommendation:** after approval, I list the offices I can match by phone and name for you to confirm on one screen, then link the people. Nothing is merged or renamed until you confirm. The one-letter codes are kept in the record but not shown.

## Part 4: Questions for Joseph

1. **Approve the companies-plus-people design?** Recommendation: yes.
2. **Auto-add:** when an office is added to a deal, add the marked people straight away, or show them ticked so you can untick before adding? Recommendation: show them ticked, one click to confirm.
3. **Role sets:** the starting lists in "Role sets by vendor type" above. Anything to add? (Each account can edit them anyway.)
4. **Grouping your 48 vendors:** OK to have me propose the office groupings for you to confirm (Part 3)?

## Part 5: Technical detail (migration `0009` or next free number, written only after approval)

- New table `vendor_companies`: id, account_id, account_path, name, kind, address_line1, address_line2, city, state, postal_code, office_phone, fax, website, notes, archived, external_ids jsonb, timestamps. Unique (account_id, name). RLS the same as `vendors` (read: my accounts or below, plus owner/superadmin/support staff; write: pulse/trakkt configure or the existing vendor write rule). Audit trigger, account_path trigger, updated_at trigger.
- `vendors` gains: `company_id uuid null references vendor_companies(id)`, `title text`, `direct_phone text`, `mobile_phone text`, `fax text`, `auto_add_to_deal boolean not null default false`, `works_with_id uuid null references vendors(id)` (a loan assistant or processor points at their loan officer; same account only, enforced by trigger).
- New table `vendor_roles`: id, account_id, account_path, vendor_kind (free text, e.g. "Lender"), name, sort_order, archived. Seeded per account with the starting role sets above as ordinary editable rows, never hardcoded in code. Same RLS as `vendor_companies`. Existing `company_name`, `phone` and `address` stay for people without a company and for history.
- `transaction_vendors` gains `company_id uuid null references vendor_companies(id)`, to record which office the deal is closing with.
- No deletes: companies and people are archived. Removing a person from a deal removes only the link, as today.
- Database tests: a second brokerage cannot see or use another's companies; a team member cannot edit a company they did not create unless they have configure permission; adding an office adds only that office's marked people.
- Down migration drops the new table and columns.
