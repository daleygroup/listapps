/**
 * Vendor directory helpers (Trakkt T8): the title companies, lenders,
 * inspectors and others a team works with, and the roles they play on a
 * deal. Pure functions only, so they are unit tested without a database.
 *
 * Categories and roles are free text the customer controls. The lists below
 * are only typing suggestions, never a fixed set.
 */

export const VENDOR_CATEGORY_SUGGESTIONS = [
  "Title",
  "Lender",
  "Inspector",
  "Termite",
  "Appraiser",
  "Attorney",
  "Home warranty",
  "Insurance",
  "Survey",
  "Photographer",
  "Contractor",
] as const;

export interface VendorInput {
  category: string;
  company_name: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
}

export type ParseResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

type FormLike = { get(name: string): FormDataEntryValue | null };

const clean = (f: FormLike, k: string, max = 500) => {
  const v = String(f.get(k) ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return v === "" ? null : v;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Reads and checks the add/edit vendor form. Never reads an account id. */
export function parseVendorForm(f: FormLike): ParseResult<VendorInput> {
  const category = clean(f, "category", 60);
  const company_name = clean(f, "company_name", 200);
  const contact_name = clean(f, "contact_name", 200);
  const email = clean(f, "email", 254);
  const notesRaw = String(f.get("notes") ?? "").trim();
  if (!category) return { ok: false, error: "Pick or type a category." };
  if (!company_name && !contact_name)
    return { ok: false, error: "Enter a company or a contact name." };
  if (email && !EMAIL.test(email))
    return { ok: false, error: "That email address does not look right." };
  return {
    ok: true,
    value: {
      category: tidyCategory(category),
      company_name,
      contact_name,
      email: email ? email.toLowerCase() : null,
      phone: clean(f, "phone", 40),
      address: clean(f, "address", 300),
      notes: notesRaw === "" ? null : notesRaw.slice(0, 2000),
    },
  };
}

/** "title", "TITLE " and "Title" are the same category. */
export function tidyCategory(raw: string): string {
  const t = raw.replace(/\s+/g, " ").trim();
  if (!t) return t;
  const known = VENDOR_CATEGORY_SUGGESTIONS.find(
    (s) => s.toLowerCase() === t.toLowerCase(),
  );
  if (known) return known;
  return t === t.toLowerCase() || t === t.toUpperCase()
    ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()
    : t;
}

/** The role a vendor plays on one deal. Defaults to the vendor's category. */
export function parseDealVendorRole(
  raw: FormDataEntryValue | null,
  category: string,
): string {
  const r = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return tidyCategory(r || category);
}

export interface VendorLike {
  id: string;
  category: string;
  company_name: string | null;
  contact_name: string | null;
}

/** "Acme Title (Jane Doe)", or whichever half exists. */
export function vendorLabel(
  v: Pick<VendorLike, "company_name" | "contact_name">,
) {
  if (v.company_name && v.contact_name)
    return `${v.company_name} (${v.contact_name})`;
  return v.company_name || v.contact_name || "Unnamed vendor";
}

/** Category groups in A-Z order, vendors A-Z inside each. */
export function groupByCategory<T extends VendorLike>(
  vendors: T[],
): { category: string; vendors: T[] }[] {
  const map = new Map<string, T[]>();
  for (const v of vendors) {
    const c = tidyCategory(v.category) || "Other";
    map.set(c, [...(map.get(c) ?? []), v]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, list]) => ({
      category,
      vendors: [...list].sort((a, b) =>
        vendorLabel(a).localeCompare(vendorLabel(b)),
      ),
    }));
}

/** Case-insensitive match on company, contact, category, email or phone digits. */
export function matchesVendor(
  v: VendorLike & { email?: string | null; phone?: string | null },
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [v.company_name, v.contact_name, v.category, v.email]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (hay.includes(q)) return true;
  const digits = q.replace(/\D/g, "");
  return (
    digits.length >= 3 && (v.phone ?? "").replace(/\D/g, "").includes(digits)
  );
}
