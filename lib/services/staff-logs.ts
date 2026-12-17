import "server-only";
import type { Sql } from "postgres";

/**
 * AD-4: read-only staff views of audit_logs and impersonation_sessions.
 * Read on the server connection; callers check the staff role first
 * (see LOG_ROLES and DETAIL_ROLES). Sales never sees any of it, because
 * the "after" values can hold customer contact details.
 */
export const LOG_ROLES = ["owner", "superadmin", "support"];
export const DETAIL_ROLES = ["owner", "superadmin"];

export interface AuditRow {
  id: string;
  occurredAt: Date;
  action: string;
  targetType: string;
  targetId: string | null;
  accountId: string | null;
  accountName: string | null;
  actorName: string | null;
  sessionId: string | null;
  reason: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface AuditFilter {
  accountId?: string;
  kind?: string;
  sessionId?: string;
  limit?: number;
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Newest first. `kind` is the part of the action before the first dot. */
export async function listAuditLog(
  sql: Sql,
  f: AuditFilter = {},
): Promise<AuditRow[]> {
  const account = f.accountId && UUID.test(f.accountId) ? f.accountId : null;
  const session = f.sessionId && UUID.test(f.sessionId) ? f.sessionId : null;
  const kind = f.kind && /^[a-z_]+$/.test(f.kind) ? f.kind : null;
  const limit = Math.min(Math.max(f.limit ?? 200, 1), 5000);
  return sql<AuditRow[]>`
    select l.id, l.occurred_at as "occurredAt", l.action, l.target_type as "targetType",
           l.target_id as "targetId", l.account_id as "accountId", a.name as "accountName",
           coalesce(u.full_name, u.email::text) as "actorName",
           l.impersonation_session_id as "sessionId", l.reason, l.before, l.after
    from public.audit_logs l
    left join public.accounts a on a.id = l.account_id
    left join public.users u on u.id = l.actor_user_id
    where (${account}::uuid is null or l.account_id = ${account})
      and (${session}::uuid is null or l.impersonation_session_id = ${session})
      and (${kind}::text is null or split_part(l.action, '.', 1) = ${kind})
    order by l.occurred_at desc, l.id
    limit ${limit}`;
}

/** The kinds that exist, for the filter. */
export async function listAuditKinds(sql: Sql): Promise<string[]> {
  const rows = await sql<{ kind: string }[]>`
    select distinct split_part(action, '.', 1) as kind from public.audit_logs order by 1`;
  return rows.map((r) => r.kind);
}

export interface ViewAsSession {
  id: string;
  staffName: string | null;
  targetName: string | null;
  reason: string;
  mode: string;
  elevatedReason: string | null;
  startedAt: Date;
  endedAt: Date | null;
  expiresAt: Date;
  noticeSentAt: Date | null;
  steps: number;
}

export async function listViewAsSessions(sql: Sql): Promise<ViewAsSession[]> {
  return sql<ViewAsSession[]>`
    select s.id,
           coalesce(su.full_name, su.email::text) as "staffName",
           coalesce(tu.full_name, tu.email::text) as "targetName",
           s.reason, s.mode, s.elevated_reason as "elevatedReason",
           s.started_at as "startedAt", s.ended_at as "endedAt", s.expires_at as "expiresAt",
           s.notification_sent_at as "noticeSentAt",
           (select count(*)::int from public.audit_logs l
             where l.impersonation_session_id = s.id) as steps
    from public.impersonation_sessions s
    left join public.users su on su.id = s.staff_user_id
    left join public.users tu on tu.id = s.target_user_id
    order by s.started_at desc
    limit 500`;
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s =
    v instanceof Date
      ? v.toISOString()
      : typeof v === "object"
        ? JSON.stringify(v)
        : String(v);
  // Spreadsheet formula injection: a leading = + - @ runs as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV of audit rows, oldest last, with a header line. */
export function auditCsv(rows: AuditRow[]): string {
  const head = [
    "occurred_at",
    "action",
    "account",
    "actor",
    "target_type",
    "target_id",
    "view_as_session",
    "reason",
    "before",
    "after",
  ];
  const lines = rows.map((r) =>
    [
      r.occurredAt,
      r.action,
      r.accountName,
      r.actorName,
      r.targetType,
      r.targetId,
      r.sessionId,
      r.reason,
      r.before,
      r.after,
    ]
      .map(cell)
      .join(","),
  );
  return [head.join(","), ...lines].join("\r\n") + "\r\n";
}
