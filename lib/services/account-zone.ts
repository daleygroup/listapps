import "server-only";
import type { requireSupabase } from "@/lib/auth/supabase-server";

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

/** The account's own time zone (accounts.timezone), or null to use the default. */
export async function accountZone(
  supabase: Supabase,
  accountId: string | null | undefined,
): Promise<string | null> {
  if (!accountId) return null;
  const { data } = await supabase
    .from("accounts")
    .select("timezone")
    .eq("id", accountId)
    .maybeSingle<{ timezone: string | null }>();
  return data?.timezone ?? null;
}
