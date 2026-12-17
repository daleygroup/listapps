import { staffConsole } from "@/lib/services/staff-console";
import {
  auditCsv,
  DETAIL_ROLES,
  listAuditLog,
} from "@/lib/services/staff-logs";

/** AD-4: the audit log as CSV, for staff Owner and Superadmins only. */
export async function GET(request: Request) {
  const who = await staffConsole();
  if (!who.ok || !DETAIL_ROLES.includes(who.staff.staffRole))
    return new Response("Not allowed.", { status: 403 });
  const p = new URL(request.url).searchParams;
  const rows = await listAuditLog(who.sql, {
    accountId: p.get("account") ?? "",
    kind: p.get("kind") ?? "",
    sessionId: p.get("session") ?? "",
    limit: 5000,
  });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(auditCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="listapps-audit-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
