import Link from "next/link";
import type { Sql } from "postgres";
import { createSupabaseAdminClient } from "@/lib/auth/supabase-admin";
import { listAccounts, listUsers } from "@/lib/services/platform-admin";
import { CreateAccountForm, CreateUserForm, UserActions } from "./admin-forms";

/**
 * The owner's admin panel: teams and brokerages, people, password resets,
 * suspensions, and test users you can sign in as. Rendered only for staff
 * with the owner or superadmin role (checked by the caller and again in
 * every action).
 */
export async function AdminPanel({ sql, meId }: { sql: Sql; meId: string }) {
  const [accounts, users] = await Promise.all([
    listAccounts(sql),
    listUsers(sql),
  ]);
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
        <div className="overflow-x-auto rounded-card border border-border">
          <table className="w-full text-sm">
            <thead className="bg-surface-muted text-left">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Type</th>
                <th className="p-2">Under</th>
                <th className="p-2">People</th>
                <th className="p-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="p-2">
                    <Link
                      href={`/staff/accounts/${a.id}`}
                      className="font-semibold text-link"
                    >
                      {a.name}
                    </Link>
                  </td>
                  <td className="p-2 capitalize">{a.accountType}</td>
                  <td className="p-2">{a.parentName ?? ""}</td>
                  <td className="p-2">{a.members}</td>
                  <td className="p-2 capitalize">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
        <div className="overflow-x-auto rounded-card border border-border">
          <table className="w-full text-sm">
            <thead className="bg-surface-muted text-left">
              <tr>
                <th className="p-2">Person</th>
                <th className="p-2">Teams</th>
                <th className="p-2">Last sign-in</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-border align-top">
                  <td className="p-2">
                    <div className="font-medium">{u.fullName ?? u.email}</div>
                    <div className="text-ink-muted">{u.email}</div>
                    <div className="flex gap-1 pt-1 text-xs">
                      {u.isTest && (
                        <span className="rounded-control bg-surface-muted px-1">
                          Test
                        </span>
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
                  </td>
                  <td className="p-2">{u.teams ?? ""}</td>
                  <td className="p-2 whitespace-nowrap">
                    {u.lastSignInAt
                      ? new Date(u.lastSignInAt).toLocaleDateString("en-US", {
                          timeZone: "America/Chicago",
                        })
                      : "Never"}
                  </td>
                  <td className="p-2">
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
                  </td>
                </tr>
              ))}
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
