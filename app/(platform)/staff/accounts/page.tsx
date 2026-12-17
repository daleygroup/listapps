import Link from "next/link";
import { Suspense } from "react";
import {
  listAccountTree,
  type TreeAccount,
} from "@/lib/services/platform-admin";
import { staffConsole } from "@/lib/services/staff-console";

export const metadata = { title: "Accounts" };

const TYPES = ["brokerage", "team", "organization", "corporate", "platform"];
const TYPE_LABEL: Record<string, string> = {
  platform: "Platform",
  corporate: "Corporate",
  organization: "Organization",
  brokerage: "Brokerage",
  team: "Team",
};

/** AD-1: every customer account as a tree; open any row to edit it. */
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

  const all = await listAccountTree(who.sql);
  const filtering = !!(q || type || status);
  const match = (a: TreeAccount) =>
    (!q || a.name.toLowerCase().includes(q)) &&
    (!type || a.accountType === type) &&
    (!status || a.status === status);
  const rows = filtering ? all.filter(match) : all;
  const minDepth = Math.min(...all.map((a) => a.depth), 0);

  const chip = (key: string, value: string, label: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (type && key !== "type") params.set("type", type);
    if (status && key !== "status") params.set("status", status);
    if (value) params.set(key, value);
    const on = (key === "type" ? type : status) === value;
    const qs = params.toString();
    return (
      <Link
        key={`${key}-${value}`}
        href={`/staff/accounts${qs ? `?${qs}` : ""}`}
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

      <p className="text-sm text-ink-muted">
        {rows.length} of {all.length} accounts
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {rows.map((a) => (
          <li key={a.id}>
            <Link
              href={`/staff/accounts/${a.id}`}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 hover:bg-surface-muted"
              style={
                filtering
                  ? undefined
                  : {
                      paddingLeft: `calc(0.75rem + ${Math.min(a.depth - minDepth, 6) * 1.25}rem)`,
                    }
              }
            >
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{a.name}</span>
                <span className="block text-sm text-ink-muted">
                  {TYPE_LABEL[a.accountType] ?? a.accountType} ·{" "}
                  {a.members === 1 ? "1 person" : `${a.members} people`} ·{" "}
                  {a.timezone.replace(/^America\//, "").replace(/_/g, " ")}
                </span>
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  a.status === "active"
                    ? "bg-surface-muted text-ink-soft"
                    : "bg-danger/10 text-danger"
                }`}
              >
                {a.status[0].toUpperCase() + a.status.slice(1)}
              </span>
              <span className="text-sm font-semibold text-link">Open</span>
            </Link>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="p-3 text-sm text-ink-muted">
            No account matches. Clear the search or filters.
          </li>
        )}
      </ul>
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
