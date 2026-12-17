import "server-only";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";

/**
 * Whether the signed-in person may change app settings: an owner or admin of
 * one of their accounts, or active ListApps staff. Only decides whether the
 * Customize link shows; the database still checks every change.
 */
export async function canCustomize(): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return false;
  const [{ data: admin }, { data: staff }] = await Promise.all([
    supabase
      .from("account_memberships")
      .select("id")
      .eq("user_id", auth.user.id)
      .eq("status", "active")
      .in("role", ["owner", "admin"])
      .limit(1),
    supabase
      .from("platform_staff")
      .select("id")
      .eq("user_id", auth.user.id)
      .eq("active", true)
      .limit(1),
  ]);
  return (admin?.length ?? 0) > 0 || (staff?.length ?? 0) > 0;
}
