import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds, myTeamMembers } from "@/lib/services/my-accounts";
import { accountZone } from "@/lib/services/account-zone";
import { todayIn } from "@/lib/due";
import { shortDate } from "@/lib/format";
import { addDays } from "@/lib/due-shift";
import {
  ACTIVITY_COLUMNS,
  activityByAgent,
  sortAgents,
  type ActivityKey,
} from "@/lib/agent-activity";
import { ReportTabs } from "./report-tabs";

export const metadata = { title: "Reports" };

const PERIODS = [
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["365", "Last 12 months"],
] as const;

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm whitespace-nowrap ${active ? "border-app-icon bg-app-tint font-semibold text-app-ink" : "border-border bg-surface text-ink-soft hover:text-ink"}`;

/**
 * P30: agent activity. What each team member logged in the period. Report
 * dates are plain (no due-date colors).
 */
export default async function ReportsPage({
  searchParams,
}: PageProps<"/pulse/reports">) {
  const sp = await searchParams;
  const days = PERIODS.some(([d]) => d === sp.days) ? String(sp.days) : "30";
  const sortKey = (
    ["name", ...ACTIVITY_COLUMNS.map((c) => c.key)] as string[]
  ).includes(String(sp.sort))
    ? (String(sp.sort) as ActivityKey | "name")
    : "total";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const zone = await accountZone(supabase, accountIds[0] ?? "");
  const today = todayIn(zone);
  const from = addDays(today, -(Number(days) - 1));
  const fromTs = `${from}T00:00:00`;

  const [members, { data: acts }, { data: done }] = await Promise.all([
    myTeamMembers(supabase, accountIds),
    supabase
      .from("activities")
      .select("user_id, kind")
      .in("account_id", accountIds)
      .gte("occurred_at", fromTs)
      .limit(50000),
    supabase
      .from("tasks")
      .select("completed_by_user_id")
      .in("account_id", accountIds)
      .eq("status", "done")
      .gte("completed_at", fromTs)
      .limit(50000),
  ]);
  const rows = sortAgents(
    activityByAgent(members, acts ?? [], done ?? []),
    sortKey,
  );
  const noUser = (acts ?? []).filter((a) => !a.user_id).length;
  const totals = Object.fromEntries(
    ACTIVITY_COLUMNS.map((c) => [
      c.key,
      rows.reduce((n, r) => n + r[c.key], 0),
    ]),
  ) as Record<ActivityKey, number>;

  const href = (over: { days?: string; sort?: string }) => {
    const p = new URLSearchParams({ days, sort: sortKey, ...over });
    if (p.get("days") === "30") p.delete("days");
    if (p.get("sort") === "total") p.delete("sort");
    const qs = p.toString();
    return `/pulse/reports${qs ? `?${qs}` : ""}`;
  };
  const head = (key: ActivityKey | "name", label: string, right = true) => (
    <th
      scope="col"
      aria-sort={
        sortKey === key ? (key === "name" ? "ascending" : "descending") : "none"
      }
      className={`px-3 py-2 font-semibold ${right ? "text-right" : "sticky left-0 bg-surface-muted text-left"}`}
    >
      <Link
        href={href({ sort: key })}
        className={sortKey === key ? "text-link" : "hover:text-link"}
      >
        {label}
        {sortKey === key ? (key === "name" ? " ↑" : " ↓") : ""}
      </Link>
    </th>
  );

  return (
    <div className="space-y-5">
      <ReportTabs current="/pulse/reports" />
      <div>
        <h1 className="text-2xl font-semibold">Agent activity</h1>
        <p className="text-sm text-ink-soft">
          What each team member logged from {shortDate(from)} to{" "}
          {shortDate(today)}. Click a column title to sort by it.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PERIODS.map(([d, label]) => (
          <Link
            key={d}
            href={href({ days: d })}
            aria-current={days === d ? "true" : undefined}
            className={chip(days === d)}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface-muted">
            <tr>
              {head("name", "Team member", false)}
              {ACTIVITY_COLUMNS.map((c) => head(c.key, c.label))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-t border-border odd:bg-surface even:bg-surface-muted"
              >
                <th
                  scope="row"
                  className="sticky left-0 bg-inherit px-3 py-2 text-left font-medium whitespace-nowrap"
                >
                  {r.name}
                </th>
                {ACTIVITY_COLUMNS.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-2 text-right tabular-nums ${c.key === "total" ? "font-semibold" : ""} ${r[c.key] ? "" : "text-ink-soft"}`}
                  >
                    {r[c.key]}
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
                Everyone
              </th>
              {ACTIVITY_COLUMNS.map((c) => (
                <td key={c.key} className="px-3 py-2 text-right tabular-nums">
                  {totals[c.key]}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-sm text-ink-soft">
        Counts come from calls, texts, emails, meetings and notes logged on
        people and deals, and tasks marked done. Texts and emails sent through
        Reach will count here once Reach is turned on.
        {noUser
          ? ` Leaves out ${noUser} imported ${noUser === 1 ? "entry" : "entries"} with no team member on ${noUser === 1 ? "it" : "them"}.`
          : ""}
      </p>
    </div>
  );
}
