import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { money } from "@/lib/format";
import { SubTabs } from "@/components/apps/sub-tabs";

export const metadata = { title: "Production" };

type Deal = {
  id: string;
  side: string;
  status: string;
  sale_price: number | null;
  list_price: number | null;
  gci: number | null;
  closed_date: string | null;
  forecast_close_date: string | null;
  lead_source: { name: string } | null;
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {sub ? <div className="text-sm text-ink-muted">{sub}</div> : null}
    </div>
  );
}

export default async function DashboardPage({
  searchParams,
}: PageProps<"/trakkt/dashboard">) {
  const sp = await searchParams;
  const thisYear = new Date().getFullYear();
  const year =
    typeof sp.year === "string" && /^\d{4}$/.test(sp.year)
      ? Number(sp.year)
      : thisYear;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data, error } = await supabase
    .from("transactions")
    .select(
      "id, side, status, sale_price, list_price, gci, closed_date, forecast_close_date, lead_source:lead_sources(name)",
    )
    .in("account_id", accountIds)
    .limit(5000)
    .returns<Deal[]>();
  const deals = data ?? [];
  const price = (d: Deal) => Number(d.sale_price ?? d.list_price ?? 0);

  const closed = deals.filter(
    (d) => d.status === "closed" && d.closed_date?.startsWith(String(year)),
  );
  const pending = deals.filter((d) => d.status === "pending");
  const listings = deals.filter((d) =>
    ["signed", "live_listing"].includes(d.status),
  );
  const pipeline = deals.filter((d) =>
    ["pipeline", "appointment_met"].includes(d.status),
  );
  const sum = (xs: Deal[], f: (d: Deal) => number) =>
    xs.reduce((s, d) => s + f(d), 0);

  const byMonth = MONTHS.map((m, i) => {
    const xs = closed.filter(
      (d) => Number(d.closed_date!.slice(5, 7)) === i + 1,
    );
    return {
      m,
      units: xs.length,
      volume: sum(xs, price),
      gci: sum(xs, (d) => Number(d.gci ?? 0)),
    };
  });
  const maxGci = Math.max(1, ...byMonth.map((x) => x.gci));

  const sources = new Map<string, { units: number; gci: number }>();
  for (const d of closed) {
    const k = d.lead_source?.name ?? "No source";
    const v = sources.get(k) ?? { units: 0, gci: 0 };
    v.units += 1;
    v.gci += Number(d.gci ?? 0);
    sources.set(k, v);
  }
  const sourceRows = [...sources.entries()].sort((a, b) => b[1].gci - a[1].gci);

  const years = [
    ...new Set(deals.map((d) => d.closed_date?.slice(0, 4)).filter(Boolean)),
  ]
    .map(Number)
    .concat(thisYear)
    .filter((v, i, a) => a.indexOf(v) === i)
    .sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <SubTabs
        current="/trakkt/dashboard"
        tabs={[
          { href: "/trakkt/dashboard", label: "Production" },
          { href: "/trakkt/dashboard/income", label: "Pending income" },
        ]}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">Production {year}</h1>
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <Link
              key={y}
              href={`/trakkt/dashboard?year=${y}`}
              className={`rounded-control border px-3 py-1 text-sm ${y === year ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface text-ink-muted hover:text-ink"}`}
            >
              {y}
            </Link>
          ))}
        </div>
      </div>
      {error ? <p className="text-sm text-danger">{error.message}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Closed"
          value={String(closed.length)}
          sub={`${money(sum(closed, price))} volume`}
        />
        <Stat
          label="Closed GCI"
          value={money(sum(closed, (d) => Number(d.gci ?? 0)))}
          sub={`${closed.filter((d) => d.side === "buyer").length} buyers · ${closed.filter((d) => d.side === "seller").length} sellers`}
        />
        <Stat
          label="Pending"
          value={String(pending.length)}
          sub={`${money(sum(pending, price))} · GCI ${money(sum(pending, (d) => Number(d.gci ?? 0)))}`}
        />
        <Stat
          label="Listings and pipeline"
          value={`${listings.length} / ${pipeline.length}`}
          sub="active listings / pipeline"
        />
      </div>

      <section className="rounded-card border border-border bg-surface p-4">
        <h2 className="mb-4 font-semibold">GCI by month</h2>
        <div className="flex h-48 items-end gap-1 sm:gap-2">
          {byMonth.map((x) => (
            <div
              key={x.m}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              <div className="text-xs font-semibold text-ink-soft">
                {x.units || ""}
              </div>
              <div
                className="w-full rounded-t bg-primary"
                style={{ height: `${(x.gci / maxGci) * 140}px` }}
                title={`${x.m}: ${x.units} closed, ${money(x.gci)} GCI, ${money(x.volume)} volume`}
              />
              <div className="text-xs text-ink-soft">{x.m}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-card border border-border bg-surface p-4">
        <h2 className="mb-3 font-semibold">Closed by lead source</h2>
        {sourceRows.length === 0 ? (
          <p className="text-sm text-ink-muted">No closings this year.</p>
        ) : null}
        <table className="w-full text-sm">
          <tbody>
            {sourceRows.map(([name, v]) => (
              <tr key={name} className="border-b border-border/60">
                <td className="py-2">{name}</td>
                <td className="py-2 text-right text-ink-muted">{v.units}</td>
                <td className="py-2 text-right">{money(v.gci)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
