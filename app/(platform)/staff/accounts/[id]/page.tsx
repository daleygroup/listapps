import Link from "next/link";
import { Suspense } from "react";
import {
  AccountDetailsForm,
  PersonRowForms,
} from "@/components/staff/account-forms";
import { getAccountDetail } from "@/lib/services/platform-admin";
import { staffConsole } from "@/lib/services/staff-console";
import { sortRows } from "@/lib/list-sort";

/** Sort choices for the People list (D-LIST): each way, by name, role or status. */
const PEOPLE_SORTS = [
  ["name.asc", "Name, A to Z"],
  ["name.desc", "Name, Z to A"],
  ["role.asc", "Role, owner first"],
  ["role.desc", "Role, member first"],
  ["status.asc", "Status, A to Z"],
  ["status.desc", "Status, Z to A"],
] as const;
const ROLE_ORDER: Record<string, number> = { owner: 0, admin: 1, member: 2 };
const ROLES = [
  ["", "Everyone"],
  ["owner", "Owners"],
  ["admin", "Admins"],
  ["member", "Members"],
] as const;

export const metadata = { title: "Account" };

const TYPE_LABEL: Record<string, string> = {
  platform: "Platform",
  corporate: "Corporate",
  organization: "Organization",
  brokerage: "Brokerage",
  team: "Team",
  individual: "Individual",
};

const CREATED = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/Chicago",
});

/** AD-2: one account. Edit details, see where it sits, manage its people. */
export default function StaffAccountPage(
  props: PageProps<"/staff/accounts/[id]">,
) {
  return (
    <Suspense fallback={<p className="text-ink-muted">Loading...</p>}>
      <Detail params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Detail({
  params,
  searchParams,
}: {
  params: PageProps<"/staff/accounts/[id]">["params"];
  searchParams: PageProps<"/staff/accounts/[id]">["searchParams"];
}) {
  const sp = await searchParams;
  const who = await staffConsole();
  if (!who.ok) return <p className="text-ink-muted">{who.message}</p>;
  const { id } = await params;
  const found = await getAccountDetail(who.sql, id);
  if (!found)
    return (
      <p className="text-ink-muted">
        That account was not found.{" "}
        <Link href="/staff/accounts" className="font-semibold text-link">
          Back to accounts
        </Link>
      </p>
    );
  const { account: a, people: everyone } = found;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const role = ROLES.some(([k]) => k === sp.role) ? String(sp.role) : "";
  const sortPick = PEOPLE_SORTS.some(([k]) => k === sp.sort)
    ? String(sp.sort)
    : "name.asc";
  const [sortKey, sortDir] = sortPick.split(".") as [
    "name" | "role" | "status",
    "asc" | "desc",
  ];
  const people = sortRows(
    everyone.filter(
      (p) =>
        (!role || p.role === role) &&
        (!q || `${p.name ?? ""} ${p.email}`.toLowerCase().includes(q)),
    ),
    (p) =>
      sortKey === "name"
        ? (p.name ?? p.email).toLowerCase()
        : sortKey === "role"
          ? (ROLE_ORDER[p.role] ?? 9)
          : p.status,
    sortDir,
  );
  const below = sortRows(a.below, (b) => b.name.toLowerCase(), "asc");
  const peopleHref = (over: Record<string, string>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({
      q,
      role,
      sort: sortPick === "name.asc" ? "" : sortPick,
      ...over,
    }))
      if (v) params.set(k, v);
    const qs = params.toString();
    return `/staff/accounts/${a.id}${qs ? `?${qs}` : ""}#people-h`;
  };
  const parent = a.above.at(-1);

  return (
    <main className="flex flex-col gap-section">
      <div>
        <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
          <Link href="/staff/accounts" className="font-semibold text-link">
            Accounts
          </Link>
          {a.above.map((p) => (
            <span key={p.id}>
              {" / "}
              <Link
                href={`/staff/accounts/${p.id}`}
                className="font-semibold text-link"
              >
                {p.name}
              </Link>
            </span>
          ))}
        </nav>
        <h1 className="text-2xl font-extrabold tracking-tight">{a.name}</h1>
        <p className="text-sm text-ink-muted">
          {TYPE_LABEL[a.accountType] ?? a.accountType}
          {parent ? ` under ${parent.name}` : ", nothing above it"} · created{" "}
          {CREATED.format(a.createdAt)}
        </p>
      </div>

      <section
        aria-labelledby="details-h"
        className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
      >
        <h2 id="details-h" className="text-lg font-bold">
          Account details
        </h2>
        <AccountDetailsForm
          canEdit={who.canEdit}
          account={{
            id: a.id,
            name: a.name,
            timezone: a.timezone,
            status: a.status,
            phone: a.phone,
            email: a.email,
            websiteUrl: a.websiteUrl,
          }}
        />
        <div className="rounded-control bg-surface-muted p-3 text-sm text-ink-soft">
          <p>
            <span className="font-semibold">Type:</span>{" "}
            {TYPE_LABEL[a.accountType] ?? a.accountType}.{" "}
            <span className="font-semibold">Sits under:</span>{" "}
            {parent ? parent.name : "nothing (independent)"}.
          </p>
          <p className="pt-1">
            Moving an account under another one, making it independent, or
            changing its type moves everything in it. That comes with proposal
            012, which shows a preview before it saves.
          </p>
        </div>
      </section>

      {below.length > 0 && (
        <section aria-labelledby="below-h" className="flex flex-col gap-2">
          <h2 id="below-h" className="text-lg font-bold">
            Accounts under it ({below.length}, A to Z)
          </h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
            {below.map((b) => (
              <li key={b.id} className="odd:bg-surface even:bg-surface-muted">
                <Link
                  href={`/staff/accounts/${b.id}`}
                  className="flex items-center justify-between gap-3 p-3 hover:bg-surface-muted"
                >
                  <span className="font-semibold">{b.name}</span>
                  <span className="text-sm text-ink-muted">
                    {TYPE_LABEL[b.accountType] ?? b.accountType} · {b.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="people-h" className="flex flex-col gap-2">
        <h2 id="people-h" className="text-lg font-bold">
          People ({everyone.length})
        </h2>
        {everyone.length > 0 && (
          <div className="flex flex-col gap-2">
            <form
              className="flex flex-wrap gap-2"
              role="search"
              action={`#people-h`}
            >
              <input
                name="q"
                defaultValue={q}
                placeholder="Search name or email"
                aria-label="Search people on this account"
                className="h-tap min-w-0 flex-1 rounded-control border border-border bg-surface px-3 text-base"
              />
              {role ? <input type="hidden" name="role" value={role} /> : null}
              <select
                name="sort"
                defaultValue={sortPick}
                aria-label="Sort people"
                className="h-tap rounded-control border border-border bg-surface px-2 text-base sm:text-sm"
              >
                {PEOPLE_SORTS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <button className="h-tap rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover">
                Show
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {ROLES.map(([k, label]) => (
                <Link
                  key={k}
                  href={peopleHref({ role: k })}
                  aria-current={role === k ? "true" : undefined}
                  className={`rounded-full border px-3 py-1 ${role === k ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface text-ink-soft hover:text-ink"}`}
                >
                  {label}
                </Link>
              ))}
              <span className="ml-auto text-ink-soft">
                {people.length} shown ·{" "}
                {PEOPLE_SORTS.find(([k]) => k === sortPick)?.[1]}
              </span>
            </div>
          </div>
        )}
        {everyone.length > 0 && people.length === 0 ? (
          <p className="text-sm text-ink-soft">No one matches.</p>
        ) : null}
        {everyone.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Nobody is on this account yet. Add someone from{" "}
            <Link href="/staff#people" className="font-semibold text-link">
              Add a person
            </Link>
            .
          </p>
        ) : people.length === 0 ? null : (
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
            {people.map((p) => (
              <li
                key={p.membershipId}
                className="odd:bg-surface even:bg-surface-muted"
              >
                <PersonRowForms
                  person={p}
                  canEdit={who.canEdit}
                  isMe={p.userId === who.userId}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
