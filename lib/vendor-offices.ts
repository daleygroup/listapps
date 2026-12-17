/**
 * Vendor offices and their people (D-021). Pure functions only, so they are
 * unit tested without a database.
 *
 * Nothing here names a customer's vendors. The import grouping works from
 * shared phone numbers and office names alone, and only proposes: a person
 * confirms every office on screen before anything is saved.
 */

export interface ImportedVendor {
  id: string;
  account_id: string;
  company_name: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  company_id: string | null;
}

export interface ProposedOffice {
  account_id: string;
  name: string;
  kind: string;
  office_phone: string | null;
  members: ImportedVendor[];
  /** Two members with the same contact name: probably the same person twice. */
  possibleDuplicates: string[];
}

/** Last 10 digits of a phone number, or null when it is too short. */
export function phoneKey(raw: string | null | undefined): string | null {
  const d = (raw ?? "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : null;
}

/** "2052622467" or "(205) 262-2467" -> "205-262-2467". Others unchanged. */
export function formatPhone(raw: string | null | undefined): string | null {
  const k = phoneKey(raw);
  if (!k || (raw ?? "").replace(/\D/g, "").length > 11) return raw ?? null;
  return `${k.slice(0, 3)}-${k.slice(3, 6)}-${k.slice(6)}`;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The office part of an imported company name: drops a trailing " - Person"
 * piece when it names the contact, and tidies spacing.
 * "Reli - Pelham - Bo Ellison" with contact "Bo Ellison" -> "Reli Pelham".
 */
export function officeDisplayName(
  company: string | null,
  contact: string | null,
): string {
  const parts = (company ?? "")
    .split(/\s+-\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const c = contact ? norm(contact) : "";
  const firstName = c.split(" ")[0] ?? "";
  const lastName = c.split(" ").slice(-1)[0] ?? "";
  while (parts.length > 1) {
    const last = norm(parts[parts.length - 1]);
    const namesContact =
      !!c &&
      (last === c ||
        last.startsWith(c) ||
        c.startsWith(last) ||
        (firstName.length > 2 && last.startsWith(firstName)) ||
        (lastName.length > 2 && last.split(" ").slice(-1)[0] === lastName));
    // A trailing piece with no office words that looks like a person's name.
    const looksLikePerson =
      /^[a-z]+ [a-z.]+( [a-z.]+)?$/.test(last) &&
      !/(title|law|bank|mortgage|office|closings|team|south|north|east|west)/.test(
        last,
      ) &&
      parts.length > 2;
    if (namesContact || looksLikePerson) parts.pop();
    else break;
  }
  // "Pat Lee - Acme Mortgage": the person first, then the office.
  if (parts.length > 1 && c && norm(parts[0]) === c) parts.shift();
  return parts.join(" ").replace(/\s+/g, " ").trim() || (contact ?? "").trim();
}

/** Office name for matching: no punctuation, no filler words. */
export function officeKey(name: string): string {
  return norm(name)
    .split(" ")
    .filter(
      (w) =>
        !["title", "llc", "inc", "co", "company", "the", "of", "and"].includes(
          w,
        ),
    )
    .join(" ");
}

const KIND_WORDS: [RegExp, string][] = [
  [/mortgage|lending|loan|bank|financial|credit union|home ?loans/, "Lender"],
  [/title|law|attorney|closing|escrow/, "Title"],
  [/termite|pest/, "Termite"],
  [/inspect/, "Home inspector"],
  [/warranty/, "Home warranty"],
  [/insurance/, "Insurance"],
  [/apprais/, "Appraiser"],
  [/survey/, "Survey"],
  [/photo|media|video/, "Photographer"],
  [/homes\b|builder|construction/, "Builder"],
  [/roof|fenc|foundation|plumb|electric|hvac|contract/, "Contractor"],
];

/** A starting guess at the vendor type from the office name; "" when unsure. */
export function kindFromName(name: string): string {
  const n = name.toLowerCase();
  return KIND_WORDS.find(([re]) => re.test(n))?.[1] ?? "";
}

/**
 * Proposes offices for people not yet in one. Two people go together when
 * they share an office phone number or the same office name, inside the same
 * account. Offices with the most people come first.
 */
export function proposeOffices(vendors: ImportedVendor[]): ProposedOffice[] {
  const loose = vendors.filter((v) => !v.company_id);
  const parent = loose.map((_, i) => i);
  const find = (i: number): number =>
    parent[i] === i ? i : (parent[i] = find(parent[i]));
  const join = (a: number, b: number) => {
    parent[find(a)] = find(b);
  };
  const seen = new Map<string, number>();
  loose.forEach((v, i) => {
    const name = officeDisplayName(v.company_name, v.contact_name);
    for (const key of [
      phoneKey(v.phone) && `p:${phoneKey(v.phone)}`,
      officeKey(name) && `n:${officeKey(name)}`,
    ]) {
      if (!key) continue;
      const k = `${v.account_id}|${key}`;
      const prev = seen.get(k);
      if (prev === undefined) seen.set(k, i);
      else join(i, prev);
    }
  });
  const groups = new Map<number, ImportedVendor[]>();
  loose.forEach((v, i) => {
    const r = find(i);
    groups.set(r, [...(groups.get(r) ?? []), v]);
  });
  return [...groups.values()]
    .map((members) => {
      const names = members.map((m) =>
        officeDisplayName(m.company_name, m.contact_name),
      );
      // The name most people share; on a tie, the shorter one.
      const count = (n: string) => names.filter((x) => x === n).length;
      const name = [...names].sort(
        (a, b) =>
          count(b) - count(a) || a.length - b.length || a.localeCompare(b),
      )[0];
      const phones = members.map((m) => phoneKey(m.phone)).filter(Boolean);
      const top = mostCommon(phones as string[]);
      const byContact = new Map<string, number>();
      for (const m of members) {
        const c = norm(m.contact_name ?? "");
        if (c) byContact.set(c, (byContact.get(c) ?? 0) + 1);
      }
      return {
        account_id: members[0].account_id,
        name,
        kind: kindFromName(names.join(" ")),
        office_phone: top ? formatPhone(top) : null,
        members: [...members].sort((a, b) =>
          (a.contact_name ?? "").localeCompare(b.contact_name ?? ""),
        ),
        possibleDuplicates: [...byContact.entries()]
          .filter(([, n]) => n > 1)
          .map(([c]) =>
            members
              .find((m) => norm(m.contact_name ?? "") === c)!
              .contact_name!.trim(),
          ),
      };
    })
    .sort(
      (a, b) =>
        b.members.length - a.members.length || a.name.localeCompare(b.name),
    );
}

function mostCommon(xs: string[]): string | null {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export interface Line {
  label: string;
  value: string;
  href?: string;
}

/**
 * The phone, fax and email lines to show for a person: their own direct line,
 * mobile, fax and email, then the office phone and fax when they have none of
 * their own.
 */
export function contactLines(
  p: {
    phone?: string | null;
    direct_phone?: string | null;
    mobile_phone?: string | null;
    fax?: string | null;
    email?: string | null;
  },
  office?: { office_phone?: string | null; fax?: string | null } | null,
): Line[] {
  const tel = (v: string) => `tel:${v.replace(/[^\d+]/g, "")}`;
  const out: Line[] = [];
  const direct = p.direct_phone || null;
  if (direct) out.push({ label: "Direct", value: direct, href: tel(direct) });
  if (p.mobile_phone)
    out.push({
      label: "Mobile",
      value: p.mobile_phone,
      href: tel(p.mobile_phone),
    });
  const officePhone = office?.office_phone || null;
  if (
    p.phone &&
    phoneKey(p.phone) !== phoneKey(officePhone) &&
    p.phone !== direct
  )
    out.push({ label: "Phone", value: p.phone, href: tel(p.phone) });
  if (officePhone)
    out.push({ label: "Office", value: officePhone, href: tel(officePhone) });
  const fax = p.fax || office?.fax || null;
  if (fax) out.push({ label: "Fax", value: fax });
  if (p.email)
    out.push({ label: "Email", value: p.email, href: `mailto:${p.email}` });
  return out;
}

type FormLike = { get(name: string): FormDataEntryValue | null };

const field = (f: FormLike, k: string, max = 200) => {
  const v = String(f.get(k) ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return v === "" ? null : v;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (f: FormLike, k: string) => {
  const v = field(f, k, 36);
  return v && UUID.test(v) ? v : null;
};

/** The person fields added by D-021: office, role, own lines, team link. */
export function parsePersonExtras(f: FormLike) {
  return {
    company_id: id(f, "company_id"),
    title: field(f, "title", 80),
    direct_phone: field(f, "direct_phone", 40),
    mobile_phone: field(f, "mobile_phone", 40),
    fax: field(f, "fax", 40),
    works_with_id: id(f, "works_with_id"),
    auto_add_to_deal: f.get("auto_add_to_deal") === "on",
  };
}

export interface OfficeInput {
  name: string;
  kind: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  office_phone: string | null;
  fax: string | null;
  website: string | null;
  notes: string | null;
}

/** Reads the add/edit office form. Never reads an account id. */
export function parseOfficeForm(
  f: FormLike,
): { ok: true; value: OfficeInput } | { ok: false; error: string } {
  const name = field(f, "name", 200);
  if (!name) return { ok: false, error: "Enter the office name." };
  const notes = String(f.get("notes") ?? "").trim();
  return {
    ok: true,
    value: {
      name,
      kind: field(f, "kind", 60),
      address_line1: field(f, "address_line1"),
      address_line2: field(f, "address_line2"),
      city: field(f, "city", 100),
      state: field(f, "state", 40),
      postal_code: field(f, "postal_code", 20),
      office_phone: field(f, "office_phone", 40),
      fax: field(f, "fax", 40),
      website: field(f, "website", 300),
      notes: notes ? notes.slice(0, 2000) : null,
    },
  };
}

/**
 * Who to tick when adding to a deal. An office: its people marked "add
 * automatically". A lead person: them and everyone who works with them.
 */
export function pretickedIds(
  pick: { kind: "office"; id: string } | { kind: "person"; id: string },
  people: {
    id: string;
    company_id: string | null;
    works_with_id: string | null;
    auto_add_to_deal: boolean;
  }[],
): { shown: string[]; ticked: string[] } {
  if (pick.kind === "office") {
    const inOffice = people.filter((p) => p.company_id === pick.id);
    return {
      shown: inOffice.map((p) => p.id),
      ticked: inOffice.filter((p) => p.auto_add_to_deal).map((p) => p.id),
    };
  }
  const team = [
    pick.id,
    ...people.filter((p) => p.works_with_id === pick.id).map((p) => p.id),
  ];
  return { shown: team, ticked: team };
}
