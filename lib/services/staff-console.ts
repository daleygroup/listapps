import "server-only";
import { connection } from "next/server";
import type { Sql } from "postgres";
import { getAuthUser } from "@/lib/auth/supabase-server";
import { getServerSql } from "@/lib/db/server";
import { getStaffMember, type StaffMember } from "./staff-tools";

/**
 * Who is looking at a staff console page. Returns a plain message instead
 * of data for anyone who is not active ListApps staff.
 */
export async function staffConsole(): Promise<
  | { ok: true; sql: Sql; userId: string; staff: StaffMember; canEdit: boolean }
  | { ok: false; message: string }
> {
  await connection();
  const sql = getServerSql();
  const user = sql ? await getAuthUser() : null;
  if (!sql || !user)
    return {
      ok: false,
      message:
        "Staff tools need DATABASE_URL and SUPABASE_SERVICE_ROLE_KEY set in Vercel.",
    };
  const staff = await getStaffMember(sql, user.id);
  if (!staff) return { ok: false, message: "This page is for ListApps staff." };
  return {
    ok: true,
    sql,
    userId: user.id,
    staff,
    canEdit: ["owner", "superadmin"].includes(staff.staffRole),
  };
}
