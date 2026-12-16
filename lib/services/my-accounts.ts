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
