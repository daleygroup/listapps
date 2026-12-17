import Link from "next/link";
import { Suspense } from "react";
import { staffConsole } from "@/lib/services/staff-console";
import { listViewAsSessions, LOG_ROLES } from "@/lib/services/staff-logs";

export const metadata = { title: "View-as sessions" };

const WHEN = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
});

/** AD-4: every view-as session, with a link to its logged steps. */
export default function SessionsPage() {
  return (
    <main className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-medium text-ink-muted">Staff console</p>
        <h1 className="text-2xl font-extrabold tracking-tight">
          View-as sessions
        </h1>
        <p className="text-sm text-ink-muted">
          Each time staff viewed ListApps as a customer: who, why, how long, and
          every step. Times are Central.
        </p>
      </div>
      <Suspense fallback={<p className="text-ink-muted">Loading...</p>}>
        <Sessions />
      </Suspense>
    </main>
  );
}

async function Sessions() {
  const who = await staffConsole();
  if (!who.ok) return <p className="text-ink-muted">{who.message}</p>;
  if (!LOG_ROLES.includes(who.staff.staffRole))
    return (
      <p className="text-ink-muted">
        View-as sessions are for the Owner, Superadmins and Support.
      </p>
    );
  const sessions = await listViewAsSessions(who.sql);
  if (sessions.length === 0)
    return (
      <p className="rounded-card border border-border bg-surface p-4 text-sm text-ink-soft">
        No one has used view as yet. Sessions start from{" "}
        <Link href="/staff#view-as" className="font-semibold text-link">
          People and view as
        </Link>
        .
      </p>
    );
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
      {sessions.map((s) => {
        const open = !s.endedAt && s.expiresAt > new Date();
        return (
          <li key={s.id} className="flex flex-col gap-1 p-3">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-bold">
                {s.staffName ?? "Staff"} viewed as {s.targetName ?? "someone"}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  open
                    ? "bg-brand-50 text-brand-700"
                    : "bg-surface-muted text-ink-soft"
                }`}
              >
                {open
                  ? "Open now"
                  : s.mode === "elevated"
                    ? "Changes allowed"
                    : "View only"}
              </span>
              <span className="ml-auto text-sm text-ink-muted">
                {WHEN.format(s.startedAt)}
                {s.endedAt ? ` to ${WHEN.format(s.endedAt)}` : ""}
              </span>
            </div>
            <p className="text-sm text-ink-soft">Reason: {s.reason}</p>
            {s.elevatedReason && (
              <p className="text-sm text-ink-soft">
                Changes allowed because: {s.elevatedReason}
              </p>
            )}
            <p className="text-sm text-ink-muted">
              {s.noticeSentAt
                ? "Customer emailed"
                : "Customer email not sent yet"}
              {" · "}
              <Link
                href={`/staff/audit?session=${s.id}`}
                className="font-semibold text-link"
              >
                {s.steps === 1 ? "1 step" : `${s.steps} steps`}
              </Link>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
