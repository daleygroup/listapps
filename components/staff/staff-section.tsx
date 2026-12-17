import { connection } from "next/server";
import { getAuthUser } from "@/lib/auth/supabase-server";
import { getServerSql } from "@/lib/db/server";
import { getActiveSession } from "@/lib/services/impersonation";
import { getStaffMember, listViewableUsers } from "@/lib/services/staff-tools";
import { StartImpersonationForm } from "./start-impersonation-form";
import { AdminPanel } from "./admin-panel";

/**
 * ListApps staff only. Customers (at any level of the tree) see a plain
 * "not available" line and nothing else. Shows nothing until D-004.
 */
type Params = Record<string, string | string[] | undefined>;

export async function StaffSection({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  // Outside the try: during the build this signal must reach Next.js.
  await connection();
  try {
    return await StaffSectionInner(await searchParams);
  } catch (err) {
    console.error("Staff page: database unavailable", err);
    return (
      <p role="alert" className="text-danger">
        Staff tools cannot reach the database. Check DATABASE_URL in Vercel
        (usually a wrong password).
      </p>
    );
  }
}

async function StaffSectionInner(sp: Params) {
  await connection();
  const sql = getServerSql();
  const user = sql ? await getAuthUser() : null;
  if (!sql || !user) {
    return (
      <p className="text-ink-muted">
        Staff tools need DATABASE_URL and SUPABASE_SERVICE_ROLE_KEY set in
        Vercel.
      </p>
    );
  }
  const staff = await getStaffMember(sql, user.id);
  if (!staff) {
    return <p className="text-ink-muted">This page is for ListApps staff.</p>;
  }
  const isAdmin = ["owner", "superadmin"].includes(staff.staffRole);
  const panel = isAdmin ? (
    <AdminPanel sql={sql} meId={user.id} sp={sp} />
  ) : null;
  if (await getActiveSession(sql, user.id)) {
    return (
      <>
        {panel}
        <p className="text-ink-muted">
          You already have a session open. End it from the banner at the top of
          the page before starting another.
        </p>
      </>
    );
  }
  return (
    <>
      {panel}
      <section id="view-as" className="flex flex-col gap-3 scroll-mt-20">
        <h2 className="text-lg font-semibold">View as a customer</h2>
        <p className="text-sm text-ink-muted">
          Sessions start view-only, show a banner the whole time, are logged
          step by step, and the person is emailed afterwards with who looked and
          when. Exporting contacts, changing passwords, email or billing, and
          deleting anything are never allowed.
        </p>
        <StartImpersonationForm
          people={await listViewableUsers(sql, user.id)}
        />
      </section>
    </>
  );
}
