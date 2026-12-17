import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import {
  createVendor,
  setVendorArchived,
  updateVendor,
} from "@/lib/services/vendor-actions";
import {
  VENDOR_CATEGORY_SUGGESTIONS,
  groupByCategory,
  matchesVendor,
  vendorLabel,
} from "@/lib/vendors";

export const metadata = { title: "Vendors" };

type Vendor = {
  id: string;
  category: string;
  company_name: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  archived: boolean;
  transaction_vendors: { id: string }[];
  title: string | null;
  office: { id: string; name: string } | null;
};

const textarea =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

function VendorFields({ v, categories }: { v?: Vendor; categories: string[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-ink-muted">
          Category
        </span>
        <input
          name="category"
          list="vendor-categories"
          defaultValue={v?.category ?? ""}
          required
          placeholder="e.g. Title"
          className={textarea}
        />
      </label>
      <In label="Company" name="company_name" defaultValue={v?.company_name} />
      <In
        label="Contact name"
        name="contact_name"
        defaultValue={v?.contact_name}
      />
      <In label="Phone" name="phone" type="tel" defaultValue={v?.phone} />
      <In label="Email" name="email" type="email" defaultValue={v?.email} />
      <In label="Address" name="address" defaultValue={v?.address} />
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-xs font-medium text-ink-muted">
          Notes
        </span>
        <textarea
          name="notes"
          rows={2}
          defaultValue={v?.notes ?? ""}
          className={textarea}
        />
      </label>
      <datalist id="vendor-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </div>
  );
}

export default async function VendorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    show?: string;
    edit?: string;
    new?: string;
    error?: string;
    saved?: string;
    archived?: string;
  }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 100);
  const showArchived = sp.show === "archived";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);

  const { data } = await supabase
    .from("vendors")
    .select(
      "id, category, company_name, contact_name, email, phone, address, notes, archived, title, transaction_vendors(id), office:vendor_companies(id, name)",
    )
    .in("account_id", accountIds)
    .order("company_name", { nullsFirst: false })
    .returns<Vendor[]>();
  const all = data ?? [];
  const active = all.filter((v) => !v.archived);
  const archivedCount = all.length - active.length;
  const list = (showArchived ? all.filter((v) => v.archived) : active).filter(
    (v) => matchesVendor(v, q),
  );
  const groups = groupByCategory(list);
  const categories = [
    ...new Set([
      ...VENDOR_CATEGORY_SUGGESTIONS,
      ...groupByCategory(all).map((g) => g.category),
    ]),
  ].sort((a, b) => a.localeCompare(b));

  return (
    <div className="space-y-5">
      <AdminTabs
        current="/trakkt/settings/vendors"
        counts={{ vendors: active.length }}
      />

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vendor people</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          Title companies, lenders, inspectors and everyone else your team works
          with. Add them once, then put them on any deal.
        </p>
      </div>

      {sp.error ? (
        <p
          role="alert"
          className="rounded-card border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger"
        >
          {sp.error}
        </p>
      ) : sp.saved ? (
        <p className="rounded-card border border-border bg-surface-muted px-4 py-2 text-sm">
          Saved.
        </p>
      ) : sp.archived ? (
        <p className="rounded-card border border-border bg-surface-muted px-4 py-2 text-sm">
          Archived. It stays on past deals and can be restored any time.
        </p>
      ) : null}

      <details
        open={sp.new === "1"}
        className="rounded-card border border-border bg-surface p-4"
      >
        <summary className="cursor-pointer text-sm font-semibold text-link">
          Add a vendor
        </summary>
        <form action={createVendor} className="mt-3 space-y-3">
          <VendorFields categories={categories} />
          <Btn>Add vendor</Btn>
        </form>
      </details>

      <form className="flex flex-wrap items-end gap-2" role="search">
        <div className="min-w-48 flex-1">
          <In
            label="Search vendors"
            name="q"
            defaultValue={q}
            placeholder="Company, person, category, email or phone"
          />
        </div>
        {showArchived ? (
          <input type="hidden" name="show" value="archived" />
        ) : null}
        <Btn kind="ghost">Search</Btn>
        <Link
          href={
            showArchived
              ? "/trakkt/settings/vendors"
              : "/trakkt/settings/vendors?show=archived"
          }
          className="py-2 text-sm text-link hover:text-link-hover"
        >
          {showArchived ? "Show active" : `Show archived (${archivedCount})`}
        </Link>
      </form>

      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {q
            ? "No vendors match that search."
            : showArchived
              ? "No archived vendors."
              : "No vendors yet. Add your first one above."}
        </p>
      ) : (
        groups.map((g) => (
          <section
            key={g.category}
            className="overflow-hidden rounded-card border border-border bg-surface"
          >
            <h2 className="border-b border-border bg-surface-muted px-4 py-2 text-xs font-medium uppercase tracking-wide text-ink-muted">
              {g.category} ({g.vendors.length})
            </h2>
            <ul className="divide-y divide-border">
              {g.vendors.map((v) => (
                <li key={v.id} className="px-4 py-3 text-sm">
                  {sp.edit === v.id ? (
                    <form action={updateVendor} className="space-y-3">
                      <input type="hidden" name="id" value={v.id} />
                      <VendorFields v={v} categories={categories} />
                      <div className="flex gap-2">
                        <Btn>Save</Btn>
                        <Link
                          href="/trakkt/settings/vendors"
                          className="rounded-control border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
                        >
                          Cancel
                        </Link>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium">{vendorLabel(v)}</div>
                        {v.office || v.title ? (
                          <div className="text-xs text-ink-muted">
                            {v.title}
                            {v.title && v.office ? " at " : null}
                            {v.office ? (
                              <Link
                                href={`/trakkt/settings/vendors/offices/${v.office.id}`}
                                className="text-link hover:text-link-hover"
                              >
                                {v.office.name}
                              </Link>
                            ) : null}
                          </div>
                        ) : null}
                        <div className="flex flex-wrap gap-x-4 text-ink-muted">
                          {v.phone ? (
                            <a
                              href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}
                              className="text-link hover:text-link-hover"
                            >
                              {v.phone}
                            </a>
                          ) : null}
                          {v.email ? (
                            <a
                              href={`mailto:${v.email}`}
                              className="break-all text-link hover:text-link-hover"
                            >
                              {v.email}
                            </a>
                          ) : null}
                          <span>
                            On {v.transaction_vendors.length}{" "}
                            {v.transaction_vendors.length === 1
                              ? "deal"
                              : "deals"}
                          </span>
                        </div>
                        {v.address ? (
                          <div className="text-ink-muted">{v.address}</div>
                        ) : null}
                        {v.notes ? (
                          <div className="mt-1 whitespace-pre-wrap text-ink-body">
                            {v.notes}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex gap-4">
                        {!v.archived ? (
                          <Link
                            href={`/trakkt/settings/vendors?edit=${v.id}`}
                            className="text-link hover:text-link-hover"
                          >
                            Edit
                          </Link>
                        ) : null}
                        <form action={setVendorArchived}>
                          <input type="hidden" name="id" value={v.id} />
                          <input
                            type="hidden"
                            name="archived"
                            value={v.archived ? "false" : "true"}
                          />
                          <button className="text-ink-muted hover:text-ink">
                            {v.archived ? "Restore" : "Archive"}
                          </button>
                        </form>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
