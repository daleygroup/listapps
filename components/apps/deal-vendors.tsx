import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import {
  addVendorToDeal,
  removeVendorFromDeal,
} from "@/lib/services/vendor-actions";
import {
  VENDOR_CATEGORY_SUGGESTIONS,
  groupByCategory,
  vendorLabel,
} from "@/lib/vendors";

type Linked = {
  id: string;
  role: string;
  vendor: {
    id: string;
    company_name: string | null;
    contact_name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
};

const control =
  "min-w-0 rounded-control border border-border bg-surface px-2 py-2 text-sm";

/**
 * Vendors on a deal (Trakkt T8): title, lender, inspector and the rest,
 * picked from the team's vendor directory. Reads as the signed-in person,
 * so Row Level Security decides what shows.
 */
export async function DealVendors({ dealId }: { dealId: string }) {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: linked }, { data: directory }] = await Promise.all([
    supabase
      .from("transaction_vendors")
      .select(
        "id, role, vendor:vendors(id, company_name, contact_name, email, phone)",
      )
      .eq("transaction_id", dealId)
      .order("role")
      .returns<Linked[]>(),
    supabase
      .from("vendors")
      .select("id, category, company_name, contact_name")
      .in("account_id", accountIds)
      .eq("archived", false)
      .returns<
        {
          id: string;
          category: string;
          company_name: string | null;
          contact_name: string | null;
        }[]
      >(),
  ]);
  const groups = groupByCategory(directory ?? []);
  const rows = (linked ?? []).filter((l) => l.vendor);

  return (
    <section className="rounded-card border border-border bg-surface p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Vendors</h2>
        <Link
          href="/trakkt/settings/vendors"
          className="text-xs text-link hover:text-link-hover"
        >
          Vendor directory
        </Link>
      </div>

      {rows.length ? (
        <ul className="mb-3 divide-y divide-border text-sm">
          {rows.map((l) => (
            <li
              key={l.id}
              className="flex items-start justify-between gap-2 py-2"
            >
              <div className="min-w-0">
                <div className="text-xs text-ink-muted">{l.role}</div>
                <div className="font-medium">{vendorLabel(l.vendor!)}</div>
                <div className="flex flex-wrap gap-x-3 text-xs">
                  {l.vendor!.phone ? (
                    <a
                      href={`tel:${l.vendor!.phone.replace(/[^\d+]/g, "")}`}
                      className="text-link hover:text-link-hover"
                    >
                      {l.vendor!.phone}
                    </a>
                  ) : null}
                  {l.vendor!.email ? (
                    <a
                      href={`mailto:${l.vendor!.email}`}
                      className="break-all text-link hover:text-link-hover"
                    >
                      {l.vendor!.email}
                    </a>
                  ) : null}
                </div>
              </div>
              <form action={removeVendorFromDeal}>
                <input type="hidden" name="id" value={l.id} />
                <button
                  className="text-xs text-ink-muted hover:text-danger"
                  aria-label={`Remove ${vendorLabel(l.vendor!)} from this deal`}
                >
                  Remove
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-ink-muted">
          No vendors on this deal yet.
        </p>
      )}

      {groups.length ? (
        <form action={addVendorToDeal} className="flex flex-wrap gap-2">
          <input type="hidden" name="transaction_id" value={dealId} />
          <select
            name="vendor_id"
            required
            defaultValue=""
            className={`${control} w-full`}
            aria-label="Vendor"
          >
            <option value="" disabled>
              Add a vendor...
            </option>
            {groups.map((g) => (
              <optgroup key={g.category} label={g.category}>
                {g.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {vendorLabel(v)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <input
            name="role"
            list="deal-vendor-roles"
            placeholder="Role (defaults to category)"
            aria-label="Role on this deal"
            className={`${control} flex-1`}
          />
          <datalist id="deal-vendor-roles">
            {VENDOR_CATEGORY_SUGGESTIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <button
            type="submit"
            className="rounded-control border border-border px-3 py-2 text-sm font-medium hover:bg-surface-muted"
          >
            Add
          </button>
        </form>
      ) : (
        <p className="text-sm">
          <Link
            href="/trakkt/settings/vendors?new=1"
            className="text-link hover:text-link-hover"
          >
            Add your first vendor
          </Link>
        </p>
      )}
    </section>
  );
}
