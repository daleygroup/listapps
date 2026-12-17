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
import {
  readColumns,
  readSort,
  sortRows,
  type SortDir,
  type SortValue,
} from "@/lib/list-sort";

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

/** Columns of the deals list. Client is always shown. */
const COLUMNS = [
  { key: "client", label: "Client" },
  { key: "address", label: "Address" },
  { key: "side", label: "Side" },
  { key: "stage", label: "Status" },
  { key: "price", label: "Price" },
  { key: "close", label: "Closing date" },
  { key: "status", label: "Main status" },
] as const;
type ColKey = (typeof COLUMNS)[number]["key"];
const COL_KEYS = COLUMNS.map((c) => c.key);
const OPTIONAL = COLUMNS.filter((c) => c.key !== "client");
const ORDER_WORDS: Record<ColKey, [string, string]> = {
  client: ["A to Z", "Z to A"],
  address: ["A to Z", "Z to A"],
  side: ["A to Z", "Z to A"],
  stage: ["A to Z", "Z to A"],
  price: ["lowest first", "highest first"],
  close: ["soonest first", "latest first"],
  status: ["A to Z", "Z to A"],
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
  transaction_tag_links: { tag_id: string }[];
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
  const side =
    sp.side === "buyer" || sp.side === "seller" ? String(sp.side) : "";
  const tag =
    typeof sp.tag === "string" && /^[0-9a-f-]{36}$/i.test(sp.tag) ? sp.tag : "";
  // The phone "Sort by" form sends sortpick=key.dir; the column chooser
  // sends col=... once per ticked box plus cols=client.
  const [pickKey, pickDir] =
    typeof sp.sortpick === "string" ? sp.sortpick.split(".") : [];
  const sortParam = pickKey ?? sp.sort;
  const dirParam = pickKey ? pickDir : sp.dir;
  const sort = readSort(sortParam, dirParam, COL_KEYS, {
    key: "close",
    dir: viewKey === "closed" ? "desc" : "asc",
  });
  const ticked = sp.col === undefined ? [] : [sp.col].flat();
  const cols = readColumns(
    sp.col !== undefined || sp.cols === "client"
      ? ["client", ...ticked].join(",")
      : sp.cols,
    COL_KEYS,
  );
  if (!cols.includes("client")) cols.unshift("client");
  const colsParam = cols.length === COL_KEYS.length ? "" : cols.join(",");
  const keep = (extra: Record<string, string>) => {
    const params = new URLSearchParams({
      view: viewKey,
      ...(q ? { q } : {}),
      ...(board ? { layout: "board" } : {}),
      ...(side ? { side } : {}),
      ...(tag ? { tag } : {}),
      ...(sortParam ? { sort: sort.key, dir: sort.dir } : {}),
      ...(colsParam ? { cols: colsParam } : {}),
      ...extra,
    });
    for (const [k, v] of [...params.entries()]) if (!v) params.delete(k);
    return `/trakkt?${params.toString()}`;
  };

  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  let query = supabase
    .from("transactions")
    .select(
      "id, side, status, address_line1, city, sale_price, list_price, forecast_close_date, closed_date, stage:pipeline_stages(id, name, sort_order), transaction_tag_links(tag_id), transaction_contacts(role, is_primary, contact:contacts(first_name, last_name))",
    )
    .in("account_id", accountIds)
    .order("forecast_close_date", {
      ascending: viewKey === "closed" ? false : true,
      nullsFirst: false,
    })
    .limit(1000);
  if (view.statuses.length) query = query.in("status", view.statuses);
  const [{ data, error }, { data: tagRows }] = await Promise.all([
    query.returns<Row[]>(),
    supabase
      .from("transaction_tags")
      .select("id, name")
      .in("account_id", accountIds)
      .order("name")
      .returns<{ id: string; name: string }[]>(),
  ]);
  const tags = tagRows ?? [];

  const filtered = (data ?? [])
    .map((t) => {
      const client =
        t.transaction_contacts.find((c) => c.is_primary)?.contact ??
        t.transaction_contacts[0]?.contact;
      return { ...t, clientName: fullName(client) };
    })
    .filter((t) => !side || t.side === side)
    .filter(
      (t) => !tag || t.transaction_tag_links.some((l) => l.tag_id === tag),
    )
    .filter(
      (t) =>
        !q ||
        `${t.clientName} ${t.address_line1 ?? ""} ${t.city ?? ""}`
          .toLowerCase()
          .includes(q),
    );

  const sortValue = (t: (typeof filtered)[number]): SortValue => {
    switch (sort.key) {
      case "client":
        return t.clientName;
      case "address":
        return `${t.address_line1 ?? ""} ${t.city ?? ""}`.trim();
      case "side":
        return t.side;
      case "stage":
        return t.stage?.name;
      case "price":
        return t.sale_price ?? t.list_price;
      case "close":
        return t.status === "closed" ? t.closed_date : t.forecast_close_date;
      case "status":
        return STATUS_LABELS[t.status] ?? t.status;
    }
  };
  const rows = sortRows(filtered, sortValue, sort.dir);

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
            {side ? <input type="hidden" name="side" value={side} /> : null}
            {tag ? <input type="hidden" name="tag" value={tag} /> : null}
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
            href={b ? keep({ layout: "board" }) : keep({ layout: "" })}
            aria-current={board === b ? "page" : undefined}
            className={`rounded-control border px-3 py-1 ${board === b ? "border-link bg-link-wash text-ink" : "border-border bg-surface text-ink-muted hover:text-ink"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      {board ? null : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-ink-soft">Side</span>
          {[
            ["", "Both"],
            ["buyer", "Buyer"],
            ["seller", "Seller"],
          ].map(([v, label]) => (
            <Link
              key={v}
              href={keep({ side: v })}
              aria-current={side === v ? "true" : undefined}
              className={`rounded-full border px-3 py-1 ${side === v ? "border-app-icon bg-app-tint font-semibold text-app-ink" : "border-border bg-surface text-ink-soft hover:text-ink"}`}
            >
              {label}
            </Link>
          ))}
          {tags.length ? (
            <form className="flex items-center gap-1">
              <input type="hidden" name="view" value={viewKey} />
              {q ? <input type="hidden" name="q" value={q} /> : null}
              {side ? <input type="hidden" name="side" value={side} /> : null}
              {sortParam ? (
                <>
                  <input type="hidden" name="sort" value={sort.key} />
                  <input type="hidden" name="dir" value={sort.dir} />
                </>
              ) : null}
              {colsParam ? (
                <input type="hidden" name="cols" value={colsParam} />
              ) : null}
              <label htmlFor="deal-tag" className="font-semibold text-ink-soft">
                Tag
              </label>
              <select
                id="deal-tag"
                name="tag"
                defaultValue={tag}
                className="h-tap max-w-48 rounded-control border border-border bg-surface px-2 text-base sm:text-sm"
              >
                <option value="">Any tag</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button className="h-tap rounded-control border border-border-strong bg-surface px-3 font-semibold text-ink-soft hover:bg-surface-muted">
                Show
              </button>
            </form>
          ) : null}
          <details className="relative ml-auto">
            <summary className="cursor-pointer list-none rounded-control border border-border-strong bg-surface px-3 py-1 font-semibold text-ink-soft hover:bg-surface-muted">
              Columns
            </summary>
            <form className="absolute right-0 z-20 mt-1 flex w-56 flex-col gap-1 rounded-card border border-border bg-surface p-3 shadow-lg">
              <input type="hidden" name="view" value={viewKey} />
              {q ? <input type="hidden" name="q" value={q} /> : null}
              {side ? <input type="hidden" name="side" value={side} /> : null}
              {tag ? <input type="hidden" name="tag" value={tag} /> : null}
              {sortParam ? (
                <>
                  <input type="hidden" name="sort" value={sort.key} />
                  <input type="hidden" name="dir" value={sort.dir} />
                </>
              ) : null}
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Show these columns
              </p>
              {OPTIONAL.map((c) => (
                <label
                  key={c.key}
                  className="flex min-h-tap items-center gap-2"
                >
                  <input
                    type="checkbox"
                    name="col"
                    value={c.key}
                    defaultChecked={cols.includes(c.key)}
                    className="h-5 w-5"
                  />
                  {c.label}
                </label>
              ))}
              <input type="hidden" name="cols" value="client" />
              <button className="mt-1 h-tap rounded-control bg-primary text-sm font-semibold text-primary-ink hover:bg-primary-hover">
                Apply
              </button>
            </form>
          </details>
        </div>
      )}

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

      {board || !rows.length ? null : (
        <DealsList
          rows={rows}
          cols={cols}
          sort={sort}
          sortHref={(key, dir) => keep({ sort: key, dir })}
          hidden={{
            view: viewKey,
            ...(q ? { q } : {}),
            ...(side ? { side } : {}),
            ...(tag ? { tag } : {}),
            ...(colsParam ? { cols: colsParam } : {}),
          }}
        />
      )}
    </div>
  );
}

type BoardRow = Row & { clientName: string };

/**
 * The deals list under the list rule: column titles that sort both ways,
 * alternating rows and only the chosen columns. A table from tablet width
 * up; stacked rows with a "Sort by" choice on phones.
 */
function DealsList({
  rows,
  cols,
  sort,
  sortHref,
  hidden,
}: {
  rows: BoardRow[];
  cols: ColKey[];
  sort: { key: ColKey; dir: SortDir };
  sortHref: (key: ColKey, dir: SortDir) => string;
  hidden: Record<string, string>;
}) {
  const shown = COLUMNS.filter((c) => cols.includes(c.key));
  const closeText = (t: BoardRow) =>
    t.status === "closed"
      ? shortDate(t.closed_date)
      : shortDate(t.forecast_close_date);
  const cell = (t: BoardRow, key: ColKey) => {
    switch (key) {
      case "client":
        return (
          <Link
            href={`/trakkt/${t.id}`}
            className="font-semibold text-ink hover:text-link"
          >
            {t.clientName || "Unnamed client"}
          </Link>
        );
      case "address":
        return address(t);
      case "side":
        return <span className="capitalize">{t.side}</span>;
      case "stage":
        return t.stage?.name ?? "";
      case "price":
        return money(t.sale_price ?? t.list_price);
      case "close":
        return closeText(t);
      case "status":
        return (
          <span
            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[t.status] ?? ""}`}
          >
            {STATUS_LABELS[t.status] ?? t.status}
          </span>
        );
    }
  };
  return (
    <>
      <form className="flex flex-wrap items-center gap-2 text-sm md:hidden">
        {Object.entries(hidden).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <label className="flex items-center gap-2 font-semibold text-ink-soft">
          Sort by
          <select
            name="sortpick"
            defaultValue={`${sort.key}.${sort.dir}`}
            className="h-tap rounded-control border border-border bg-surface px-2 text-base text-ink"
          >
            {COLUMNS.flatMap((c) => [
              <option key={`${c.key}.asc`} value={`${c.key}.asc`}>
                {c.label}, {ORDER_WORDS[c.key][0]}
              </option>,
              <option key={`${c.key}.desc`} value={`${c.key}.desc`}>
                {c.label}, {ORDER_WORDS[c.key][1]}
              </option>,
            ])}
          </select>
        </label>
        <button className="h-tap rounded-control border border-border-strong bg-surface px-3 font-semibold text-ink-soft hover:bg-surface-muted">
          Sort
        </button>
      </form>
      <ul className="overflow-hidden rounded-card border border-border bg-surface md:hidden">
        {rows.map((t) => (
          <li key={t.id} className="odd:bg-surface even:bg-surface-muted">
            <Link href={`/trakkt/${t.id}`} className="block px-4 py-3">
              <div className="font-semibold">
                {t.clientName || "Unnamed client"}
              </div>
              <div className="text-sm text-ink-soft">
                {address(t)} · <span className="capitalize">{t.side}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span>{money(t.sale_price ?? t.list_price)}</span>
                {closeText(t) ? (
                  <span className="text-ink-soft">{closeText(t)}</span>
                ) : null}
                {t.stage?.name ? (
                  <span className="text-ink-soft">{t.stage.name}</span>
                ) : null}
                {cell(t, "status")}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-card border border-border bg-surface md:block">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface-muted text-left">
            <tr>
              {shown.map((c) => {
                const on = sort.key === c.key;
                const next: SortDir = on && sort.dir === "asc" ? "desc" : "asc";
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={
                      on
                        ? sort.dir === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    className="whitespace-nowrap px-3 py-2 font-semibold"
                  >
                    <Link
                      href={sortHref(c.key, next)}
                      className={`inline-flex items-center gap-1 ${on ? "text-app-ink" : "text-ink-soft hover:text-ink"}`}
                    >
                      {c.label}
                      <span aria-hidden className="text-xs">
                        {on ? (sort.dir === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr
                key={t.id}
                className="border-t border-border odd:bg-surface even:bg-surface-muted hover:bg-app-tint"
              >
                {shown.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-2 ${c.key === "address" || c.key === "stage" ? "max-w-64 truncate" : "whitespace-nowrap"}`}
                  >
                    {cell(t, c.key)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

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
