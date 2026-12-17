import Link from "next/link";
import { Suspense } from "react";
import {
  listAccountTree,
  type TreeAccount,
} from "@/lib/services/platform-admin";
import { staffConsole } from "@/lib/services/staff-console";
import {
  ColumnChooser,
  PhoneSort,
  SortTh,
  type ListColumn,
} from "@/components/list/list-rule";
import { readListParams, sortRows, type SortDir } from "@/lib/list-sort";

export const metadata = { title: "Accounts" };

const TYPES = ["brokerage", "team", "organization", "corporate", "platform"];
const TYPE_LABEL: Record<string, string> = {
  platform: "Platform",
  corporate: "Corporate",
  organization: "Organization",
  brokerage: "Brokerage",
  team: "Team",
};

const COLUMNS = [
  { key: "name", label: "Account" },
  { key: "type", label: "Type" },
  { key: "people", label: "People", words: ["fewest first", "most first"] },
  { key: "timezone", label: "Time zone" },
  { key: "status", label: "Status" },
] as const satisfies readonly ListColumn<string>[];
type ColKey = (typeof COLUMNS)[number]["key"];
const KEYS = COLUMNS.map((c) => c.key);

const zone = (tz: string) => tz.replace(/^America\//, "").replace(/_/g, " ");
const statusLabel = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * AD-1: every customer account as a tree; open any row to edit it. Follows
 * the list rule: click a column title to sort (the tree order comes back
 * when no sort is chosen), Columns chooser, alternating rows.
 */
export default function StaffAccountsPage(props: PageProps<"/staff/accounts">) {
  return (
    <main className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-medium text-ink-muted">Staff console</p>
        <h1 className="text-2xl font-extrabold tracking-tight">Accounts</h1>
        <p className="text-sm text-ink-muted">
          Every customer account as a tree. Open any row to edit it. Only
          ListApps staff see this page.
        </p>
      </div>
      <Suspense fallback={<p className="text-ink-muted">Loading...</p>}>
        <Accounts searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Accounts({
  searchParams,
}: {
  searchParams: PageProps<"/staff/accounts">["searchParams"];
}) {
  const who = await staffConsole();
  if (!who.ok) return <p className="text-ink-muted">{who.message}</p>;
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().toLowerCase();
  const type = typeof sp.type === "string" ? sp.type : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const { sort, cols, colsParam } = readListParams(sp, KEYS, "name");
  const shown = COLUMNS.filter((c) => cols.includes(c.key));

  const all = await listAccountTree(who.sql);
  const filtering = !!(q || type || status);
  const match = (a: TreeAccount) =>
    (!q || a.name.toLowerCase().includes(q)) &&
    (!type || a.accountType === type) &&
    (!status || a.status === status);
  const filtered = filtering ? all.filter(match) : all;
  const value = (a: TreeAccount, key: ColKey) =>
    key === "name"
      ? a.name
      : key === "type"
        ? (TYPE_LABEL[a.accountType] ?? a.accountType)
        : key === "people"
          ? a.members
          : key === "timezone"
            ? zone(a.timezone)
            : a.status;
  const rows = sort
    ? sortRows(filtered, (a) => value(a, sort.key), sort.dir)
    : filtered;
  const indent = !filtering && !sort;
  const minDepth = Math.min(...all.map((a) => a.depth), 0);

  const base = {
    q,
    type,
    status,
    sort: sort?.key ?? "",
    dir: sort?.dir ?? "",
    cols: colsParam,
  };
  const href = (over: Partial<typeof base>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...over }))
      if (v) params.set(k, v);
    const qs = params.toString();
    return `/staff/accounts${qs ? `?${qs}` : ""}`;
  };
  const sortHref = (key: ColKey, dir: SortDir) => href({ sort: key, dir });

  const chip = (key: "type" | "status", value: string, label: string) => {
    const on = (key === "type" ? type : status) === value;
    return (
      <Link
        key={`${key}-${value}`}
        href={href({ [key]: value })}
        aria-current={on ? "true" : undefined}
        className={`inline-flex min-h-tap items-center rounded-full border px-3 text-sm font-semibold ${
          on
            ? "border-brand-600 bg-brand-50 text-brand-700"
            : "border-border bg-surface text-ink-soft hover:bg-surface-muted"
        }`}
      >
        {label}
      </Link>
    );
  };
  const badge = (a: TreeAccount) => (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
        a.status === "active"
          ? "bg-surface-muted text-ink-soft"
          : "bg-danger/10 text-danger"
      }`}
    >
      {statusLabel(a.status)}
    </span>
  );
  const pad = (a: TreeAccount) =>
    indent
      ? {
          paddingLeft: `calc(0.75rem + ${Math.min(a.depth - minDepth, 6) * 1.25}rem)`,
        }
      : undefined;

  return (
    <>
      <form className="flex flex-wrap gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search account name"
          aria-label="Search account name"
          className="h-tap min-w-0 flex-1 rounded-control border border-border bg-surface px-3 text-base"
        />
        {type && <input type="hidden" name="type" value={type} />}
        {status && <input type="hidden" name="status" value={status} />}
        {sort && <input type="hidden" name="sort" value={sort.key} />}
        {sort && <input type="hidden" name="dir" value={sort.dir} />}
        {colsParam && <input type="hidden" name="cols" value={colsParam} />}
        <button className="h-tap rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover">
          Search
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {chip("type", "", "All types")}
        {TYPES.filter((t) => all.some((a) => a.accountType === t)).map((t) =>
          chip("type", t, TYPE_LABEL[t]),
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {chip("status", "", "All statuses")}
        {chip("status", "active", "Active")}
        {chip("status", "suspended", "Suspended")}
        {chip("status", "closed", "Closed")}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-ink-muted">
          {rows.length} of {all.length} accounts
          {sort ? (
            <>
              {" · "}
              <Link
                href={href({ sort: "", dir: "" })}
                className="font-semibold text-link"
              >
                Back to tree order
              </Link>
            </>
          ) : null}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <PhoneSort
            tableFrom="lg"
            columns={COLUMNS}
            value={sort ? `${sort.key}.${sort.dir}` : ""}
            hidden={{ q, type, status, cols: colsParam }}
          />
          <ColumnChooser
            optional={COLUMNS.filter((c) => c.key !== "name")}
            shown={cols}
            required="name"
            hidden={{
              q,
              type,
              status,
              sort: sort?.key ?? "",
              dir: sort?.dir ?? "",
            }}
          />
        </div>
      </div>

      <ul className="overflow-hidden rounded-card border border-border bg-surface lg:hidden">
        {rows.map((a) => (
          <li key={a.id} className="odd:bg-surface even:bg-surface-muted">
            <Link
              href={`/staff/accounts/${a.id}`}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3"
              style={pad(a)}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{a.name}</span>
                <span className="block text-sm text-ink-soft">
                  {TYPE_LABEL[a.accountType] ?? a.accountType} ·{" "}
                  {a.members === 1 ? "1 person" : `${a.members} people`} ·{" "}
                  {zone(a.timezone)}
                </span>
              </span>
              {badge(a)}
            </Link>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="p-3 text-sm text-ink-muted">
            No account matches. Clear the search or filters.
          </li>
        )}
      </ul>

      <div className="hidden overflow-x-auto rounded-card border border-border bg-surface lg:block">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface-muted text-left">
            <tr>
              {shown.map((c) => {
                const on = sort?.key === c.key;
                const next: SortDir =
                  on && sort?.dir === "asc" ? "desc" : "asc";
                return (
                  <SortTh
                    key={c.key}
                    label={c.label}
                    on={on}
                    dir={sort?.dir ?? "asc"}
                    href={sortHref(c.key, next)}
                  />
                );
              })}
              <th scope="col" className="px-3 py-2">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr
                key={a.id}
                className="border-t border-border odd:bg-surface even:bg-surface-muted hover:bg-brand-50"
              >
                {shown.map((c) => (
                  <td
                    key={c.key}
                    className="whitespace-nowrap px-3 py-2"
                    style={c.key === "name" ? pad(a) : undefined}
                  >
                    {c.key === "name" ? (
                      <Link
                        href={`/staff/accounts/${a.id}`}
                        className="font-semibold text-ink hover:text-link"
                      >
                        {a.name}
                      </Link>
                    ) : c.key === "status" ? (
                      badge(a)
                    ) : (
                      value(a, c.key)
                    )}
                  </td>
                ))}
                <td className="px-3 py-2 text-right">
                  <Link
                    href={`/staff/accounts/${a.id}`}
                    className="font-semibold text-link"
                  >
                    Open
                  </Link>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={shown.length + 1} className="p-3 text-ink-muted">
                  No account matches. Clear the search or filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {who.canEdit && (
        <p className="text-sm text-ink-muted">
          To add a brokerage or team, use{" "}
          <Link href="/staff#teams" className="font-semibold text-link">
            Add a brokerage or team
          </Link>
          .
        </p>
      )}
    </>
  );
}
