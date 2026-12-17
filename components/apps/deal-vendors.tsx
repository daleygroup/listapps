import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { removeVendorFromDeal } from "@/lib/services/vendor-actions";
import { addVendorsToDeal } from "@/lib/services/vendor-office-actions";
import { contactLines, pretickedIds } from "@/lib/vendor-offices";
import { groupByCategory, vendorLabel } from "@/lib/vendors";

type Office = {
  id: string;
  name: string;
  office_phone: string | null;
  fax: string | null;
};

type Linked = {
  id: string;
  role: string;
  vendor: {
    id: string;
    company_name: string | null;
    contact_name: string | null;
    email: string | null;
    phone: string | null;
    direct_phone: string | null;
    mobile_phone: string | null;
    fax: string | null;
    office: Office | null;
  } | null;
};

type Person = {
  id: string;
  category: string;
  company_name: string | null;
  contact_name: string | null;
  title: string | null;
  company_id: string | null;
  works_with_id: string | null;
  auto_add_to_deal: boolean;
};

const control =
  "min-w-0 rounded-control border border-border bg-surface px-2 py-2 text-sm";
const ghost =
  "rounded-control border border-border px-3 py-2 text-sm font-medium hover:bg-surface-muted";
const tidy = (s: string | null) => s?.replace(/\s+/g, " ").trim() || null;

/**
 * Vendors on a deal (T8, D-021). Add a whole office (its marked people come
 * pre-ticked) or a lead person such as a loan officer (their assistant and
 * processor come pre-ticked). Picking is a plain link round trip
 * (?vendors=office:<id> or person:<id>), so it works without JavaScript.
 * Reads as the signed-in person, so Row Level Security decides what shows.
 */
export async function DealVendors({
  dealId,
  pick,
}: {
  dealId: string;
  pick?: string;
}) {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: linked }, { data: directory }, { data: offices }] =
    await Promise.all([
      supabase
        .from("transaction_vendors")
        .select(
          "id, role, vendor:vendors(id, company_name, contact_name, email, phone, direct_phone, mobile_phone, fax, office:vendor_companies(id, name, office_phone, fax))",
        )
        .eq("transaction_id", dealId)
        .order("role")
        .returns<Linked[]>(),
      supabase
        .from("vendors")
        .select(
          "id, category, company_name, contact_name, title, company_id, works_with_id, auto_add_to_deal",
        )
        .in("account_id", accountIds)
        .eq("archived", false)
        .returns<Person[]>(),
      supabase
        .from("vendor_companies")
        .select("id, name, office_phone, fax")
        .in("account_id", accountIds)
        .eq("archived", false)
        .order("name")
        .returns<Office[]>(),
    ]);
  const people = directory ?? [];
  const byId = new Map(people.map((p) => [p.id, p]));
  const rows = (linked ?? []).filter((l) => l.vendor);
  const onDeal = new Set(rows.map((r) => r.vendor!.id));

  // The pick being confirmed, if any.
  const [pickKind, pickId = ""] = (pick ?? "").split(":");
  const pickedOffice =
    pickKind === "office" ? offices?.find((o) => o.id === pickId) : undefined;
  const chosen = pickedOffice
    ? pretickedIds({ kind: "office", id: pickId }, people)
    : pickKind === "person" && byId.has(pickId)
      ? pretickedIds({ kind: "person", id: pickId }, people)
      : null;
  const dealHref = `/trakkt/${dealId}`;

  // Pick a person from the leads: anyone not working under someone else.
  const personGroups = groupByCategory(people.filter((p) => !p.works_with_id));

  return (
    <section
      id="vendors"
      className="scroll-mt-4 rounded-card border border-border bg-surface p-4"
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Vendors</h2>
        <Link
          href="/trakkt/settings/vendors/offices"
          className="text-xs text-link hover:text-link-hover"
        >
          Vendor offices
        </Link>
      </div>

      {rows.length ? (
        <ul className="mb-3 divide-y divide-border text-sm">
          {rows.map((l) => {
            const v = l.vendor!;
            return (
              <li
                key={l.id}
                className="flex items-start justify-between gap-2 py-2"
              >
                <div className="min-w-0">
                  <div className="text-xs text-ink-muted">{l.role}</div>
                  <div className="font-medium">
                    {tidy(v.contact_name) || vendorLabel(v)}
                  </div>
                  {v.office || v.company_name ? (
                    <div className="text-xs text-ink-body">
                      {v.office?.name ?? tidy(v.company_name)}
                    </div>
                  ) : null}
                  <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                    {contactLines(v, v.office).map((c) => (
                      <span key={c.label} className="min-w-0">
                        <span className="text-ink-muted">{c.label} </span>
                        {c.href ? (
                          <a
                            href={c.href}
                            className="break-all text-link hover:text-link-hover"
                          >
                            {c.value}
                          </a>
                        ) : (
                          c.value
                        )}
                      </span>
                    ))}
                  </div>
                </div>
                <form action={removeVendorFromDeal}>
                  <input type="hidden" name="id" value={l.id} />
                  <button
                    className="text-xs text-ink-muted hover:text-danger"
                    aria-label={`Remove ${vendorLabel(v)} from this deal`}
                  >
                    Remove
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-ink-muted">
          No vendors on this deal yet.
        </p>
      )}

      {chosen ? (
        <form
          action={addVendorsToDeal}
          className="space-y-2 rounded-card border border-link/30 bg-link-wash p-3"
        >
          <input type="hidden" name="transaction_id" value={dealId} />
          {pickedOffice ? (
            <input type="hidden" name="company_id" value={pickedOffice.id} />
          ) : null}
          <div className="text-sm font-semibold">
            {pickedOffice
              ? `Add from ${pickedOffice.name}`
              : `Add ${tidy(byId.get(pickId)?.contact_name ?? null) ?? "this person"} and their team`}
          </div>
          {chosen.shown.length === 0 ? (
            <p className="text-sm text-ink-muted">
              Nobody is in this office yet.{" "}
              <Link
                href={`/trakkt/settings/vendors/offices/${pickId}?add=1`}
                className="text-link"
              >
                Add people
              </Link>
            </p>
          ) : (
            <ul className="space-y-1 text-sm">
              {chosen.shown.map((id) => {
                const p = byId.get(id)!;
                return (
                  <li key={id}>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        name="vendor_ids"
                        value={id}
                        defaultChecked={
                          chosen.ticked.includes(id) && !onDeal.has(id)
                        }
                        className="mt-0.5 h-4 w-4 shrink-0"
                      />
                      <span className="min-w-0">
                        {tidy(p.contact_name) || vendorLabel(p)}
                        <span className="text-ink-muted">
                          {p.title ? `, ${p.title}` : ""}
                          {onDeal.has(id) ? " (already on this deal)" : ""}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="rounded-control bg-primary px-3 py-2 text-sm font-semibold text-primary-ink hover:bg-primary-hover"
            >
              Add ticked people
            </button>
            <Link href={`${dealHref}#vendors`} className="text-sm text-link">
              Cancel
            </Link>
          </div>
        </form>
      ) : (
        <div className="space-y-2">
          {offices?.length ? (
            <form action={dealHref} className="flex gap-2">
              <select
                name="vendors"
                required
                defaultValue=""
                className={`${control} flex-1`}
                aria-label="Office"
              >
                <option value="" disabled>
                  Add an office...
                </option>
                {offices.map((o) => (
                  <option key={o.id} value={`office:${o.id}`}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button type="submit" className={ghost}>
                Next
              </button>
            </form>
          ) : null}
          {personGroups.length ? (
            <form action={dealHref} className="flex gap-2">
              <select
                name="vendors"
                required
                defaultValue=""
                className={`${control} flex-1`}
                aria-label="Person"
              >
                <option value="" disabled>
                  Add a person (e.g. a loan officer)...
                </option>
                {personGroups.map((g) => (
                  <optgroup key={g.category} label={g.category}>
                    {g.vendors.map((v) => (
                      <option key={v.id} value={`person:${v.id}`}>
                        {[tidy(v.contact_name), tidy(v.company_name)]
                          .filter(Boolean)
                          .join(" - ")}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button type="submit" className={ghost}>
                Next
              </button>
            </form>
          ) : (
            <p className="text-sm">
              <Link
                href="/trakkt/settings/vendors/offices?new=1"
                className="text-link hover:text-link-hover"
              >
                Add your first vendor office
              </Link>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
