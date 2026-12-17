import Link from "next/link";
import type { Sql } from "postgres";
import { createSupabaseAdminClient } from "@/lib/auth/supabase-admin";
import {
  listAccounts,
  listUsers,
  type AdminUser,
} from "@/lib/services/platform-admin";
import {
  ColumnChooser,
  PhoneSort,
  SortTh,
  type ListColumn,
} from "@/components/list/list-rule";
import { readListParams, sortRows, type SortDir } from "@/lib/list-sort";
import { CreateAccountForm, CreateUserForm, UserActions } from "./admin-forms";

/**
 * The owner's admin panel: teams and brokerages, people, password resets,
 * suspensions, and test users you can sign in as. Rendered only for staff
 * with the owner or superadmin role (checked by the caller and again in
 * every action). The People list follows the list rule (sortable column
 * titles, filters, column chooser, alternating rows).
 */
const COLUMNS = [
  { key: "person", label: "Person" },
  { key: "kind", label: "Kind" },
  { key: "teams", label: "Teams" },
  {
    key: "signin",
    label: "Last sign-in",
    words: ["oldest first", "newest first"],
  },
] as const satisfies readonly ListColumn<string>[];
type ColKey = (typeof COLUMNS)[number]["key"];
const KEYS = COLUMNS.map((c) => c.key);
const KINDS = [
  ["", "Everyone"],
  ["customer", "Customers"],
  ["staff", "Staff"],
  ["test", "Test users"],
  ["suspended", "Suspended"],
] as const;

const kindOf = (u: AdminUser) =>
  [
    u.staffRole ? `Staff: ${u.staffRole}` : "",
    u.isTest ? "Test" : "",
    u.status === "suspended" ? "Suspended" : "",
  ]
    .filter(Boolean)
    .join(", ") || "Customer";

const signedIn = (u: AdminUser) =>
  u.lastSignInAt
    ? new Date(u.lastSignInAt).toLocaleDateString("en-US", {
        timeZone: "America/Chicago",
      })
    : "Never";

export async function AdminPanel({
  sql,
  meId,
  sp,
}: {
  sql: Sql;
  meId: string;
  sp: Record<string, string | string[] | undefined>;
}) {
  const [accounts, allUsers] = await Promise.all([
    listAccounts(sql),
    listUsers(sql),
  ]);
  const q = (typeof sp.q === "string" ? sp.q : "").trim().toLowerCase();
  const kind = KINDS.some(([k]) => k === sp.kind) ? String(sp.kind) : "";
  const { sort, cols, colsParam } = readListParams(sp, KEYS, "person");
  const shown = COLUMNS.filter((c) => cols.includes(c.key));
  const value = (u: AdminUser, key: ColKey) =>
    key === "person"
      ? (u.fullName ?? u.email)
      : key === "kind"
        ? kindOf(u)
        : key === "teams"
          ? u.teams
          : u.lastSignInAt
            ? new Date(u.lastSignInAt).getTime()
            : null;
  const filtered = allUsers.filter(
    (u) =>
      (!q ||
        u.email.toLowerCase().includes(q) ||
        (u.fullName ?? "").toLowerCase().includes(q)) &&
      (!kind ||
        (kind === "staff" && !!u.staffRole) ||
        (kind === "test" && u.isTest) ||
        (kind === "suspended" && u.status === "suspended") ||
        (kind === "customer" && !u.staffRole && !u.isTest)),
  );
  const users = sort
    ? sortRows(filtered, (u) => value(u, sort.key), sort.dir)
    : filtered;
  const base = {
    q,
    kind,
    sort: sort?.key ?? "",
    dir: sort?.dir ?? "",
    cols: colsParam,
  };
  const href = (over: Partial<typeof base>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...over }))
      if (v) params.set(k, v);
    const qs = params.toString();
    return `/staff${qs ? `?${qs}` : ""}#people`;
  };
  const actions = (u: AdminUser) => (
    <UserActions
      user={{
        id: u.id,
        email: u.email,
        isTest: u.isTest,
        isStaff: !!u.staffRole,
        suspended: u.status === "suspended",
        isMe: u.id === meId,
      }}
    />
  );
  const tags = (u: AdminUser) => (
    <div className="flex flex-wrap gap-1 pt-1 text-xs">
      {u.isTest && (
        <span className="rounded-control bg-surface-muted px-1">Test</span>
      )}
      {u.staffRole && (
        <span className="rounded-control bg-surface-muted px-1 capitalize">
          Staff: {u.staffRole}
        </span>
      )}
      {u.status === "suspended" && (
        <span className="rounded-control bg-surface-muted px-1 text-danger">
          Suspended
        </span>
      )}
    </div>
  );
  const adminReady = createSupabaseAdminClient() !== null;
  return (
    <div className="flex flex-col gap-section">
      {!adminReady && (
        <p className="rounded-card bg-surface-muted p-4 text-sm text-ink-muted">
          Creating people, resets, suspending and signing in as test users need
          SUPABASE_SERVICE_ROLE_KEY set in Vercel. Creating teams works now.
        </p>
      )}

      <section id="teams" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="text-lg font-semibold">Brokerages and teams</h2>
        <p className="text-sm text-ink-soft">
          {accounts.length} brokerages and teams. Search, sort and open them on{" "}
          <Link href="/staff/accounts" className="font-semibold text-link">
            Accounts
          </Link>
          .
        </p>
        <details className="rounded-card border border-border p-3">
          <summary className="cursor-pointer font-medium">
            Add a brokerage or team
          </summary>
          <div className="pt-3">
            <CreateAccountForm accounts={accounts} />
          </div>
        </details>
      </section>

      <section id="people" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="text-lg font-semibold">People</h2>
        <form
          action="/staff#people"
          className="flex flex-wrap gap-2"
          role="search"
        >
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name or email"
            aria-label="Search name or email"
            className="h-tap min-w-0 flex-1 rounded-control border border-border bg-surface px-3 text-base"
          />
          {kind && <input type="hidden" name="kind" value={kind} />}
          {sort && <input type="hidden" name="sort" value={sort.key} />}
          {sort && <input type="hidden" name="dir" value={sort.dir} />}
          {colsParam && <input type="hidden" name="cols" value={colsParam} />}
          <button className="h-tap rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover">
            Search
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {KINDS.map(([k, label]) => (
            <Link
              key={k}
              href={href({ kind: k })}
              aria-current={kind === k ? "true" : undefined}
              className={`inline-flex min-h-tap items-center rounded-full border px-3 text-sm font-semibold ${
                kind === k
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-border bg-surface text-ink-soft hover:bg-surface-muted"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-ink-soft">
            {users.length} of {allUsers.length} people
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <PhoneSort
              tableFrom="lg"
              columns={COLUMNS}
              value={sort ? `${sort.key}.${sort.dir}` : ""}
              hidden={{ q, kind, cols: colsParam }}
            />
            <ColumnChooser
              optional={COLUMNS.filter((c) => c.key !== "person")}
              shown={cols}
              required="person"
              hidden={{ q, kind, sort: sort?.key ?? "", dir: sort?.dir ?? "" }}
            />
          </div>
        </div>
        <ul className="overflow-hidden rounded-card border border-border bg-surface lg:hidden">
          {users.map((u) => (
            <li
              key={u.id}
              className="flex flex-col gap-2 p-3 odd:bg-surface even:bg-surface-muted"
            >
              <div>
                <div className="font-semibold">{u.fullName ?? u.email}</div>
                <div className="break-all text-sm text-ink-soft">{u.email}</div>
                {tags(u)}
                {u.teams ? (
                  <div className="pt-1 text-sm text-ink-soft">{u.teams}</div>
                ) : null}
                <div className="text-sm text-ink-soft">
                  Last sign-in: {signedIn(u)}
                </div>
              </div>
              {actions(u)}
            </li>
          ))}
          {users.length === 0 && (
            <li className="p-3 text-sm text-ink-muted">
              No one matches. Clear the search or filter.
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
                      href={href({ sort: c.key, dir: next })}
                    />
                  );
                })}
                <th
                  scope="col"
                  className="px-3 py-2 font-semibold text-ink-soft"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr
                  key={u.id}
                  className="border-t border-border align-top odd:bg-surface even:bg-surface-muted"
                >
                  {shown.map((c) => (
                    <td key={c.key} className="px-3 py-2">
                      {c.key === "person" ? (
                        <>
                          <div className="font-semibold">
                            {u.fullName ?? u.email}
                          </div>
                          <div className="text-ink-soft">{u.email}</div>
                          {tags(u)}
                        </>
                      ) : c.key === "signin" ? (
                        <span className="whitespace-nowrap">{signedIn(u)}</span>
                      ) : c.key === "kind" ? (
                        kindOf(u)
                      ) : (
                        (u.teams ?? "")
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2">{actions(u)}</td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={shown.length + 1} className="p-3 text-ink-muted">
                    No one matches. Clear the search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <details className="rounded-card border border-border p-3">
          <summary className="cursor-pointer font-medium">Add a person</summary>
          <div className="pt-3">
            <CreateUserForm accounts={accounts} />
          </div>
        </details>
      </section>
    </div>
  );
}
