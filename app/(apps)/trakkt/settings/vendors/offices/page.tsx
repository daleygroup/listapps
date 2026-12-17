import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import { createOffice } from "@/lib/services/vendor-office-actions";
import { OfficeFields } from "@/components/apps/office-fields";
import { VENDOR_CATEGORY_SUGGESTIONS } from "@/lib/vendors";

export const metadata = { title: "Vendor offices" };

type Office = {
  id: string;
  name: string;
  kind: string | null;
  office_phone: string | null;
  city: string | null;
  archived: boolean;
  vendors: { id: string; archived: boolean }[];
};

export default async function OfficesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    show?: string;
    new?: string;
    error?: string;
    grouped?: string;
  }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 100);
  const showArchived = sp.show === "archived";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data }, { count: loose }, { count: people }] = await Promise.all([
    supabase
      .from("vendor_companies")
      .select(
        "id, name, kind, office_phone, city, archived, vendors(id, archived)",
      )
      .in("account_id", accountIds)
      .order("name")
      .returns<Office[]>(),
    supabase
      .from("vendors")
      .select("id", { count: "exact", head: true })
      .in("account_id", accountIds)
      .is("company_id", null)
      .eq("archived", false),
    supabase
      .from("vendors")
      .select("id", { count: "exact", head: true })
      .in("account_id", accountIds)
      .eq("archived", false),
  ]);
  const all = data ?? [];
  const active = all.filter((o) => !o.archived);
  const list = (showArchived ? all.filter((o) => o.archived) : active).filter(
    (o) =>
      !q ||
      [o.name, o.kind, o.city, o.office_phone]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  const kinds = [
    ...new Set([
      ...VENDOR_CATEGORY_SUGGESTIONS,
      ...all.map((o) => o.kind).filter((k): k is string => !!k),
    ]),
  ].sort();

  return (
    <div className="space-y-5">
      <AdminTabs
        current="/trakkt/settings/vendors/offices"
        counts={{ offices: active.length, vendors: people ?? undefined }}
      />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Vendor offices
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          Each office (for example a title company&rsquo;s Pelham branch) keeps
          its address, office phone and fax once. Everyone who works there picks
          them up. Add an office to a deal and its people come with it.
        </p>
      </div>

      <Banner
        error={sp.error}
        ok={
          sp.grouped
            ? `Created ${sp.grouped} ${sp.grouped === "1" ? "office" : "offices"} and moved their people in.`
            : null
        }
      />

      {loose ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-link/30 bg-link-wash px-4 py-3 text-sm">
          <span>
            {loose} {loose === 1 ? "person is" : "people are"} not in an office
            yet.
          </span>
          <Link
            href="/trakkt/settings/vendors/group"
            className="font-semibold text-link hover:text-link-hover"
          >
            Review suggested offices
          </Link>
        </div>
      ) : null}

      <details
        open={sp.new === "1"}
        className="rounded-card border border-border bg-surface p-4"
      >
        <summary className="cursor-pointer text-sm font-semibold text-link">
          Add an office
        </summary>
        <form action={createOffice} className="mt-3 space-y-3">
          <OfficeFields kinds={kinds} />
          <Btn>Add office</Btn>
        </form>
      </details>

      <form className="flex flex-wrap items-end gap-2" role="search">
        <div className="min-w-48 flex-1">
          <In
            label="Search offices"
            name="q"
            defaultValue={sp.q}
            placeholder="Name, type, city or phone"
          />
        </div>
        {showArchived ? (
          <input type="hidden" name="show" value="archived" />
        ) : null}
        <Btn kind="ghost">Search</Btn>
        <Link
          href={
            showArchived
              ? "/trakkt/settings/vendors/offices"
              : "/trakkt/settings/vendors/offices?show=archived"
          }
          className="py-2 text-sm text-link hover:text-link-hover"
        >
          {showArchived
            ? "Show active"
            : `Show archived (${all.length - active.length})`}
        </Link>
      </form>

      {list.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {q ? "No offices match that search." : "No offices yet."}
        </p>
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-surface-muted text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Office</th>
                <th className="hidden px-4 py-2 font-medium sm:table-cell">
                  Type
                </th>
                <th className="hidden px-4 py-2 font-medium md:table-cell">
                  Office phone
                </th>
                <th className="px-4 py-2 text-right font-medium">People</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-2">
                    <Link
                      href={`/trakkt/settings/vendors/offices/${o.id}`}
                      className="font-medium text-link hover:text-link-hover"
                    >
                      {o.name}
                    </Link>
                    <div className="text-xs text-ink-muted sm:hidden">
                      {[o.kind, o.office_phone].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td className="hidden px-4 py-2 text-ink-body sm:table-cell">
                    {o.kind}
                  </td>
                  <td className="hidden px-4 py-2 md:table-cell">
                    {o.office_phone}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {o.vendors.filter((v) => !v.archived).length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
