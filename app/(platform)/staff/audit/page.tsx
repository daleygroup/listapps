import Link from "next/link";
import { Suspense } from "react";
import { listAccountTree } from "@/lib/services/platform-admin";
import { staffConsole } from "@/lib/services/staff-console";
import {
  DETAIL_ROLES,
  listAuditKinds,
  listAuditLog,
  LOG_ROLES,
} from "@/lib/services/staff-logs";

export const metadata = { title: "Audit log" };

const WHEN = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
});

/** AD-4: the audit log, read-only, newest first. */
export default function AuditPage(props: PageProps<"/staff/audit">) {
  return (
    <main className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-medium text-ink-muted">Staff console</p>
        <h1 className="text-2xl font-extrabold tracking-tight">Audit log</h1>
        <p className="text-sm text-ink-muted">
          Every logged change, newest first. Nothing here can be edited or
          deleted. Times are Central.
        </p>
      </div>
      <Suspense fallback={<p className="text-ink-muted">Loading...</p>}>
        <Log searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Log({
  searchParams,
}: {
  searchParams: PageProps<"/staff/audit">["searchParams"];
}) {
  const who = await staffConsole();
  if (!who.ok) return <p className="text-ink-muted">{who.message}</p>;
  if (!LOG_ROLES.includes(who.staff.staffRole))
    return (
      <p className="text-ink-muted">
        The audit log is for the Owner, Superadmins and Support.
      </p>
    );
  const details = DETAIL_ROLES.includes(who.staff.staffRole);
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");
  const filter = {
    accountId: str("account"),
    kind: str("kind"),
    sessionId: str("session"),
  };
  const [rows, kinds, accounts] = await Promise.all([
    listAuditLog(who.sql, filter),
    listAuditKinds(who.sql),
    listAccountTree(who.sql),
  ]);
  const qs = new URLSearchParams(
    Object.entries(filter).filter(([, v]) => v) as [string, string][],
  );
  const exportQs = new URLSearchParams(
    [
      ["account", filter.accountId],
      ["kind", filter.kind],
      ["session", filter.sessionId],
    ].filter(([, v]) => v),
  ).toString();

  return (
    <>
      <form className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          Account
          <select
            name="account"
            defaultValue={filter.accountId}
            className="h-tap max-w-full rounded-control border border-border bg-surface px-3 text-base"
          >
            <option value="">All accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Kind
          <select
            name="kind"
            defaultValue={filter.kind}
            className="h-tap rounded-control border border-border bg-surface px-3 text-base"
          >
            <option value="">All kinds</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>
        {filter.sessionId && (
          <input type="hidden" name="session" value={filter.sessionId} />
        )}
        <button className="h-tap rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover">
          Show
        </button>
        {details && (
          <a
            href={`/staff/audit/export${exportQs ? `?${exportQs}` : ""}`}
            className="inline-flex h-tap items-center rounded-control border border-border-strong px-4 text-sm font-semibold text-ink-soft hover:bg-surface-muted"
          >
            Export as CSV
          </a>
        )}
      </form>
      {filter.sessionId && (
        <p className="text-sm text-ink-soft">
          Showing the steps of one view-as session.{" "}
          <Link href="/staff/audit" className="font-semibold text-link">
            Show everything
          </Link>
        </p>
      )}
      <p className="text-sm text-ink-muted">
        {rows.length === 200 ? "Newest 200 entries" : `${rows.length} entries`}
        {qs.size ? " matching" : ""}
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {rows.map((r) => (
          <li key={r.id} className="p-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-bold">
                {r.action.replace(/[._]/g, " ")}
              </span>
              <span className="text-sm text-ink-soft">
                {r.accountName ?? "No account"} · by{" "}
                {r.actorName ?? "the system"}
              </span>
              {r.sessionId && (
                <Link
                  href={`/staff/audit?session=${r.sessionId}`}
                  className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-bold text-ink-soft"
                >
                  During view as
                </Link>
              )}
              <span className="ml-auto text-sm text-ink-muted">
                {WHEN.format(r.occurredAt)}
              </span>
            </div>
            {r.reason && (
              <p className="pt-1 text-sm text-ink-soft">Reason: {r.reason}</p>
            )}
            {details && (r.before || r.after) && (
              <details className="pt-1 text-sm">
                <summary className="cursor-pointer font-semibold text-link">
                  What changed
                </summary>
                <div className="grid gap-2 pt-2 sm:grid-cols-2">
                  {r.before && (
                    <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-control bg-surface-muted p-2 text-xs">
                      Before: {JSON.stringify(r.before, null, 1)}
                    </pre>
                  )}
                  {r.after && (
                    <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-control bg-surface-muted p-2 text-xs">
                      After: {JSON.stringify(r.after, null, 1)}
                    </pre>
                  )}
                </div>
              </details>
            )}
          </li>
        ))}
        {rows.length === 0 && (
          <li className="p-3 text-sm text-ink-muted">Nothing logged here.</li>
        )}
      </ul>
    </>
  );
}
