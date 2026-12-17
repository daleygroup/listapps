import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  address,
  fullName,
  money,
  shortDate,
} from "@/lib/format";

export const metadata = { title: "Trakkt" };

const VIEWS: Record<string, { label: string; statuses: string[] }> = {
  active: {
    label: "Active",
    statuses: [
      "pipeline",
      "appointment_met",
      "signed",
      "live_listing",
      "pending",
    ],
  },
  pending: { label: "Pending", statuses: ["pending"] },
  listings: { label: "Listings", statuses: ["signed", "live_listing"] },
  pipeline: { label: "Pipeline", statuses: ["pipeline", "appointment_met"] },
  closed: { label: "Closed", statuses: ["closed"] },
  lost: { label: "Lost / Expired", statuses: ["lost", "expired"] },
  all: { label: "All", statuses: [] },
};

type Row = {
  id: string;
  side: string;
  status: string;
  address_line1: string | null;
  city: string | null;
  sale_price: number | null;
  list_price: number | null;
  forecast_close_date: string | null;
  closed_date: string | null;
  stage: { id: string; name: string; sort_order: number } | null;
  transaction_contacts: {
    role: string;
    is_primary: boolean;
    contact: { first_name: string | null; last_name: string | null } | null;
  }[];
};

export default async function TrakktPage({
  searchParams,
}: PageProps<"/trakkt">) {
  const sp = await searchParams;
  const viewKey =
    typeof sp.view === "string" && VIEWS[sp.view] ? sp.view : "active";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const view = VIEWS[viewKey];
  const board = sp.layout === "board";
  const keep = (extra: Record<string, string>) =>
    `/trakkt?${new URLSearchParams({ view: viewKey, ...(q ? { q } : {}), ...(board ? { layout: "board" } : {}), ...extra }).toString()}`;

  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  let query = supabase
    .from("transactions")
    .select(
      "id, side, status, address_line1, city, sale_price, list_price, forecast_close_date, closed_date, stage:pipeline_stages(id, name, sort_order), transaction_contacts(role, is_primary, contact:contacts(first_name, last_name))",
    )
    .in("account_id", accountIds)
    .order("forecast_close_date", {
      ascending: viewKey === "closed" ? false : true,
      nullsFirst: false,
    })
    .limit(1000);
  if (view.statuses.length) query = query.in("status", view.statuses);
  const { data, error } = await query.returns<Row[]>();

  const rows = (data ?? [])
    .map((t) => {
      const client =
        t.transaction_contacts.find((c) => c.is_primary)?.contact ??
        t.transaction_contacts[0]?.contact;
      return { ...t, clientName: fullName(client) };
    })
    .filter(
      (t) =>
        !q ||
        `${t.clientName} ${t.address_line1 ?? ""} ${t.city ?? ""}`
          .toLowerCase()
          .includes(q),
    );

  const volume = rows.reduce(
    (s, t) => s + Number(t.sale_price ?? t.list_price ?? 0),
    0,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Deals</h1>
          <p className="text-sm text-ink-muted">
            {rows.length} {rows.length === 1 ? "deal" : "deals"} ·{" "}
            {money(volume)} volume
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <form className="flex-1 sm:w-72">
            <input type="hidden" name="view" value={viewKey} />
            {board ? <input type="hidden" name="layout" value="board" /> : null}
            <input
              name="q"
              defaultValue={q}
              placeholder="Search client or address"
              className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </form>
          <Link
            href="/trakkt/new"
            className="whitespace-nowrap rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:opacity-90"
          >
            + New deal
          </Link>
        </div>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {Object.entries(VIEWS).map(([key, v]) => (
          <Link
            key={key}
            href={keep({ view: key })}
            className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm ${
              key === viewKey
                ? "border-primary bg-primary text-primary-ink"
                : "border-border bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            {v.label}
          </Link>
        ))}
      </div>

      <div
        className="flex items-center gap-1 text-sm"
        role="group"
        aria-label="Layout"
      >
        {[
          ["List", false],
          ["Board", true],
        ].map(([label, b]) => (
          <Link
            key={String(label)}
            href={
              b
                ? keep({ layout: "board" })
                : `/trakkt?${new URLSearchParams({ view: viewKey, ...(q ? { q } : {}) }).toString()}`
            }
            aria-current={board === b ? "page" : undefined}
            className={`rounded-control border px-3 py-1 ${board === b ? "border-link bg-link-wash text-ink" : "border-border bg-surface text-ink-muted hover:text-ink"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      {error ? (
        <p className="text-sm text-danger">
          Could not load deals: {error.message}
        </p>
      ) : null}
      {!error && rows.length === 0 ? (
        <div className="rounded-card border border-dashed border-border bg-surface p-10 text-center text-sm text-ink-muted">
          No deals here yet.
        </div>
      ) : null}

      {board && rows.length ? <Board rows={rows} /> : null}

      {board ? null : (
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
          {rows.map((t) => (
            <li key={t.id}>
              <Link
                href={`/trakkt/${t.id}`}
                className="grid gap-1 px-4 py-3 hover:bg-surface-muted sm:grid-cols-[minmax(0,1fr)_10rem_9rem_8rem] sm:items-center"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">
                    {t.clientName || "Unnamed client"}
                  </div>
                  <div className="truncate text-sm text-ink-muted">
                    {address(t)} · <span className="capitalize">{t.side}</span>
                  </div>
                </div>
                <div className="text-sm text-ink-muted sm:truncate">
                  {t.stage?.name ?? ""}
                </div>
                <div className="text-sm">
                  {money(t.sale_price ?? t.list_price)}
                  <div className="text-xs text-ink-muted">
                    {t.status === "closed"
                      ? `Closed ${shortDate(t.closed_date)}`
                      : t.forecast_close_date
                        ? `Close ${shortDate(t.forecast_close_date)}`
                        : ""}
                  </div>
                </div>
                <div className="sm:text-right">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[t.status] ?? ""}`}
                  >
                    {STATUS_LABELS[t.status] ?? t.status}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type BoardRow = Row & { clientName: string };

/** Deals as columns by pipeline stage, each with a count and dollar total. */
function Board({ rows }: { rows: BoardRow[] }) {
  const cols = new Map<
    string,
    { name: string; order: number; deals: BoardRow[] }
  >();
  for (const t of rows) {
    const key = t.stage?.id ?? "none";
    const col = cols.get(key) ?? {
      name: t.stage?.name ?? "No stage",
      order: t.stage?.sort_order ?? Number.MAX_SAFE_INTEGER,
      deals: [],
    };
    col.deals.push(t);
    cols.set(key, col);
  }
  const ordered = [...cols.entries()].sort(
    ([, a], [, b]) => a.order - b.order || a.name.localeCompare(b.name),
  );
  return (
    <div className="-mx-gutter overflow-x-auto px-gutter pb-2 lg:-mx-8 lg:px-8">
      <div className="flex items-start gap-3">
        {ordered.map(([key, col]) => {
          const total = col.deals.reduce(
            (s, t) => s + Number(t.sale_price ?? t.list_price ?? 0),
            0,
          );
          return (
            <section
              key={key}
              aria-label={col.name}
              className="w-64 shrink-0 rounded-card border border-border bg-surface-muted sm:w-72"
            >
              <header className="border-b border-border px-3 py-2">
                <h2 className="truncate text-sm font-semibold" title={col.name}>
                  {col.name}
                </h2>
                <div className="text-xs text-ink-muted">
                  {col.deals.length} · {money(total)}
                </div>
              </header>
              <ul className="space-y-2 p-2">
                {col.deals.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/trakkt/${t.id}`}
                      className="block rounded-control border border-border bg-surface p-2 text-sm shadow-sm hover:border-link"
                    >
                      <div className="truncate font-medium">
                        {t.clientName || "Unnamed client"}
                      </div>
                      <div className="truncate text-xs text-ink-muted">
                        {address(t)}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                        <span>{money(t.sale_price ?? t.list_price)}</span>
                        <span className="text-ink-muted">
                          {t.status === "closed"
                            ? shortDate(t.closed_date)
                            : shortDate(t.forecast_close_date)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
