import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { money } from "@/lib/format";
import { leadSourceReport, NO_SOURCE } from "@/lib/lead-source-report";
import { ReportTabs } from "../report-tabs";

export const metadata = { title: "Lead sources" };

/**
 * P30: lead sources. For each source, all time: people, deals, closed,
 * closing rate and GCI closed. Uses the account's own source names.
 */
export default async function LeadSourcesReport() {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: sources }, { data: contacts }, { data: deals }] =
    await Promise.all([
      supabase
        .from("lead_sources")
        .select("id, name")
        .in("account_id", accountIds),
      supabase
        .from("contacts")
        .select("lead_source_id")
        .in("account_id", accountIds)
        .eq("status", "active")
        .limit(100000),
      supabase
        .from("transactions")
        .select("lead_source_id, status, gci")
        .in("account_id", accountIds)
        .limit(100000),
    ]);
  const rows = leadSourceReport(sources ?? [], contacts ?? [], deals ?? []);
  const total = rows.reduce(
    (t, r) => ({
      people: t.people + r.people,
      deals: t.deals + r.deals,
      closed: t.closed + r.closed,
      gci: t.gci + r.gci,
    }),
    { people: 0, deals: 0, closed: 0, gci: 0 },
  );
  const cols = [
    ["people", "People"],
    ["deals", "Deals"],
    ["closed", "Closed"],
    ["rate", "Closing rate"],
    ["gci", "GCI closed"],
  ] as const;
  const show = (
    k: (typeof cols)[number][0],
    r: typeof total & { rate?: number | null },
  ) =>
    k === "gci"
      ? money(r.gci)
      : k === "rate"
        ? r.rate == null
          ? "None"
          : `${r.rate}%`
        : r[k];

  return (
    <div className="space-y-5">
      <ReportTabs current="/pulse/reports/sources" />
      <div>
        <h1 className="text-2xl font-semibold">Lead sources</h1>
        <p className="text-sm text-ink-soft">
          Where your people and deals came from, all time. Closing rate is the
          share of a source&apos;s deals that closed.
        </p>
      </div>

      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface-muted">
            <tr>
              <th
                scope="col"
                className="sticky left-0 bg-surface-muted px-3 py-2 text-left font-semibold"
              >
                Source
              </th>
              {cols.map(([k, label]) => (
                <th
                  key={k}
                  scope="col"
                  className="px-3 py-2 text-right font-semibold whitespace-nowrap"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.name}
                className="border-t border-border odd:bg-surface even:bg-surface-muted"
              >
                <th
                  scope="row"
                  className={`sticky left-0 bg-inherit px-3 py-2 text-left font-medium ${r.name === NO_SOURCE ? "text-ink-soft" : ""}`}
                >
                  {r.name}
                </th>
                {cols.map(([k]) => (
                  <td
                    key={k}
                    className="px-3 py-2 text-right whitespace-nowrap tabular-nums"
                  >
                    {show(k, r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-border bg-surface-muted font-semibold">
            <tr>
              <th
                scope="row"
                className="sticky left-0 bg-surface-muted px-3 py-2 text-left"
              >
                All sources
              </th>
              {cols.map(([k]) => (
                <td
                  key={k}
                  className="px-3 py-2 text-right whitespace-nowrap tabular-nums"
                >
                  {show(k, {
                    ...total,
                    rate: total.deals
                      ? Math.round((total.closed / total.deals) * 100)
                      : null,
                  })}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
