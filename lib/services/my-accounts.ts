import "server-only";
import type { requireSupabase } from "@/lib/auth/supabase-server";

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

/**
 * The accounts whose records belong on this person's own screens: every
 * account they are an active member of, plus everything below it. This is
 * the same rule Row Level Security uses for customers.
 *
 * ListApps staff can read every account through RLS (support needs that),
 * so Pulse and Trakkt lists filter by this set. Otherwise a staff member's
 * own contacts and deals would be mixed with every customer's and every
 * test team's. Returns an empty list for someone on no team.
 */
export async function myAccountIds(supabase: Supabase): Promise<string[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data: memberships } = await supabase
    .from("account_memberships")
    .select("account:accounts(path)")
    .eq("user_id", auth.user.id)
    .eq("status", "active")
    .returns<{ account: { path: string } | null }[]>();
  const roots = (memberships ?? [])
    .map((m) => m.account?.path)
    .filter((p): p is string => !!p);
  if (roots.length === 0) return [];
  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, path")
    .returns<{ id: string; path: string }[]>();
  return (accounts ?? [])
    .filter((a) =>
      roots.some((r) => a.path === r || a.path.startsWith(`${r}.`)),
    )
    .map((a) => a.id);
}

export interface TeamMember {
  id: string;
  name: string;
}

/** People on this person's teams, for "assign to". Always includes themself. */
export async function myTeamMembers(
  supabase: Supabase,
  accountIds: string[],
): Promise<TeamMember[]> {
  const { data: auth } = await supabase.auth.getUser();
  const me = auth.user;
  const { data } = await supabase
    .from("account_memberships")
    .select("user_id, user:users(full_name, email)")
    .in("account_id", accountIds)
    .eq("status", "active")
    .returns<
      {
        user_id: string;
        user: { full_name: string | null; email: string } | null;
      }[]
    >();
  const byId = new Map<string, string>();
  for (const m of data ?? []) {
    byId.set(m.user_id, m.user?.full_name || m.user?.email || "Team member");
  }
  if (me && !byId.has(me.id)) byId.set(me.id, me.email ?? "Me");
  return [...byId.entries()]
    .map(([id, name]) => ({ id, name: id === me?.id ? `${name} (me)` : name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
