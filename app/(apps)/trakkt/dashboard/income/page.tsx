import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { incomeSettingsFor } from "@/lib/services/income-settings";
import { SubTabs } from "@/components/apps/sub-tabs";
import { byMonth, type IncomeDeal } from "@/lib/income";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  address,
  money,
  shortDate,
} from "@/lib/format";

export const metadata = { title: "Pending income" };

const SCOPES: Record<string, { label: string; statuses: string[] }> = {
  pending: { label: "Under contract", statuses: ["pending"] },
  open: {
    label: "All open deals",
    statuses: [
      "pipeline",
      "appointment_met",
      "signed",
      "live_listing",
      "pending",
    ],
  },
  closed: { label: "Closed", statuses: ["closed"] },
};

type Row = IncomeDeal & {
  account_id: string;
  address_line1: string | null;
  city: string | null;
};

export default async function PendingIncomePage({
  searchParams,
}: PageProps<"/trakkt/dashboard/income">) {
  const sp = await searchParams;
  const scopeKey =
    typeof sp.scope === "string" && SCOPES[sp.scope] ? sp.scope : "pending";
  const scope = SCOPES[scopeKey];
  const thisYear = new Date().getFullYear();
  const year =
    typeof sp.year === "string" && /^\d{4}$/.test(sp.year)
      ? Number(sp.year)
      : thisYear;

  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  let query = supabase
    .from("transactions")
    .select(
      "id, account_id, side, status, address_line1, city, sale_price, list_price, gci, closed_date, forecast_close_date, custom, commission_lines(payee_kind, amount)",
    )
    .in("account_id", accountIds)
    .in("status", scope.statuses)
    .limit(2000);
  if (scopeKey === "closed")
    query = query
      .gte("closed_date", `${year}-01-01`)
      .lte("closed_date", `${year}-12-31`);
  const [{ data, error }, settings] = await Promise.all([
    query.returns<Row[]>(),
    incomeSettingsFor(supabase, accountIds),
  ]);

  // Each deal uses its own account's settings (or the nearest above it).
  const rows = data ?? [];
  const groups = new Map<string, Row[]>();
  for (const r of rows)
    groups.set(r.account_id, [...(groups.get(r.account_id) ?? []), r]);
  const parts = [...groups.entries()].map(([acct, deals]) =>
    byMonth(deals, settings.get(acct) ?? null),
  );
  const monthMap = new Map<string, (typeof parts)[number]["months"][number]>();
  for (const p of parts)
    for (const m of p.months) {
      const cur = monthMap.get(m.key);
      if (!cur) monthMap.set(m.key, { ...m, deals: [...m.deals] });
      else {
        cur.deals.push(...m.deals);
        cur.closings += m.closings;
        cur.volume += m.volume;
        cur.gci += m.gci;
        cur.keeps += m.keeps;
        cur.estimated += m.estimated;
      }
    }
  const months = [...monthMap.values()].sort((a, b) =>
    a.key.localeCompare(b.key),
  );
  const undated = parts.flatMap((p) => p.undated);
  const totals = months.reduce(
    (t, m) => ({
      closings: t.closings + m.closings,
      volume: t.volume + m.volume,
      gci: t.gci + m.gci,
      keeps: t.keeps + m.keeps,
    }),
    { closings: 0, volume: 0, gci: 0, keeps: 0 },
  );
  const href = (extra: Record<string, string>) =>
    `/trakkt/dashboard/income?${new URLSearchParams({ scope: scopeKey, ...(scopeKey === "closed" ? { year: String(year) } : {}), ...extra }).toString()}`;

  return (
    <div className="space-y-5">
      <SubTabs
        current="/trakkt/dashboard/income"
        tabs={[
          { href: "/trakkt/dashboard", label: "Production" },
          { href: "/trakkt/dashboard/income", label: "Pending income" },
        ]}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Pending income
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Closings and commission by month. A deal&rsquo;s own GCI is used
            when it has one; otherwise it is estimated from the percents in{" "}
            <Link
              href="/trakkt/settings/income"
              className="text-link hover:text-link-hover"
            >
              Income settings
            </Link>{" "}
            and marked est.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(SCOPES).map(([key, s]) => (
          <Link
            key={key}
            href={`/trakkt/dashboard/income?scope=${key}`}
            className={`rounded-full border px-3 py-1 text-sm ${
              key === scopeKey
                ? "border-primary bg-primary text-primary-ink"
                : "border-border bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            {s.label}
          </Link>
        ))}
        {scopeKey === "closed"
          ? [thisYear, thisYear - 1, thisYear - 2].map((y) => (
              <Link
                key={y}
                href={href({ year: String(y) })}
                className={`rounded-control border px-3 py-1 text-sm ${
                  y === year
                    ? "border-link bg-link-wash text-ink"
                    : "border-border bg-surface text-ink-muted hover:text-ink"
                }`}
              >
                {y}
              </Link>
            ))
          : null}
      </div>

      {error ? (
        <p className="text-sm text-danger">Could not load deals.</p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Closings", String(totals.closings)],
          ["Volume", money(totals.volume)],
          ["GCI", money(totals.gci)],
          ["Team keeps", money(totals.keeps)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-card border border-border bg-surface p-4"
          >
            <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {label}
            </div>
            <div className="mt-1 text-xl font-semibold sm:text-2xl">
              {value}
            </div>
          </div>
        ))}
      </div>

      {months.length === 0 ? (
        <p className="text-sm text-ink-muted">
          No deals with a close date here yet.
        </p>
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          <div className="hidden grid-cols-[minmax(0,1fr)_5rem_8rem_8rem_8rem] gap-2 border-b border-border bg-surface-muted px-4 py-2 text-xs font-medium uppercase tracking-wide text-ink-muted sm:grid">
            <span>Month</span>
            <span className="text-right">Closings</span>
            <span className="text-right">Volume</span>
            <span className="text-right">GCI</span>
            <span className="text-right">Team keeps</span>
          </div>
          {months.map((m) => (
            <details
              key={m.key}
              className="border-b border-border last:border-0"
            >
              <summary className="grid cursor-pointer grid-cols-2 gap-x-2 gap-y-1 px-4 py-3 text-sm hover:bg-surface-muted sm:grid-cols-[minmax(0,1fr)_5rem_8rem_8rem_8rem]">
                <span className="font-medium">{m.label}</span>
                <span className="text-right">
                  {m.closings}
                  <span className="text-ink-muted sm:hidden"> closings</span>
                </span>
                <span className="text-ink-muted sm:text-right sm:text-ink">
                  {money(m.volume)}
                </span>
                <span className="text-right font-medium">
                  {money(m.gci)}
                  {m.estimated ? (
                    <span className="ml-1 text-xs font-normal text-ink-muted">
                      ({m.estimated} est.)
                    </span>
                  ) : null}
                </span>
                <span className="col-span-2 text-right text-ink-muted sm:col-span-1 sm:text-ink">
                  <span className="sm:hidden">Team keeps </span>
                  {money(m.keeps)}
                </span>
              </summary>
              <ul className="divide-y divide-border bg-canvas text-sm">
                {m.deals
                  .sort((a, b) => a.when.localeCompare(b.when))
                  .map((d) => (
                    <li key={d.id}>
                      <Link
                        href={`/trakkt/${d.id}`}
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 hover:bg-surface-muted"
                      >
                        <span className="min-w-0">
                          <span className="font-medium">{address(d)}</span>
                          <span className="ml-2 text-xs capitalize text-ink-muted">
                            {d.side} · {shortDate(d.when)}
                          </span>
                        </span>
                        <span className="flex items-center gap-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[d.status] ?? ""}`}
                          >
                            {STATUS_LABELS[d.status] ?? d.status}
                          </span>
                          <span>
                            {money(d.gci)}
                            {d.estimated ? (
                              <span className="ml-1 text-xs text-ink-muted">
                                est.
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </details>
          ))}
        </div>
      )}

      {undated.length ? (
        <p className="text-sm text-ink-muted">
          {undated.length} {undated.length === 1 ? "deal has" : "deals have"} no{" "}
          {scopeKey === "closed" ? "closed" : "expected close"} date, so{" "}
          {undated.length === 1 ? "it is" : "they are"} not counted above:{" "}
          {undated.slice(0, 8).map((d, i) => (
            <span key={d.id}>
              {i ? ", " : ""}
              <Link href={`/trakkt/${d.id}`} className="text-link">
                {address(d)}
              </Link>
            </span>
          ))}
          {undated.length > 8 ? ` and ${undated.length - 8} more` : ""}.
        </p>
      ) : null}
    </div>
  );
}
