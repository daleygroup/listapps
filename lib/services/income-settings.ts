import "server-only";
import type { requireSupabase } from "@/lib/auth/supabase-server";
import type { IncomeSettings } from "@/lib/income";

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

/**
 * Income settings for each of the given accounts: its own row, else the
 * nearest account above it that has one (a brokerage's settings flow down
 * to teams without their own).
 */
export async function incomeSettingsFor(
  supabase: Supabase,
  accountIds: string[],
): Promise<Map<string, IncomeSettings | null>> {
  const [{ data: accounts }, { data: rows }] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, path")
      .returns<{ id: string; path: string }[]>(),
    supabase
      .from("income_settings")
      .select(
        "account_id, default_buyer_percent, listing_percent_field, buyer_percent_field",
      )
      .returns<(IncomeSettings & { account_id: string })[]>(),
  ]);
  const pathOf = new Map((accounts ?? []).map((a) => [a.id, a.path]));
  const byPath = new Map(
    (rows ?? [])
      .filter((r) => pathOf.has(r.account_id))
      .map((r) => [pathOf.get(r.account_id)!, r]),
  );
  const out = new Map<string, IncomeSettings | null>();
  for (const id of accountIds) {
    const parts = (pathOf.get(id) ?? "").split(".");
    let found: IncomeSettings | null = null;
    for (let n = parts.length; n > 0 && !found; n--)
      found = byPath.get(parts.slice(0, n).join(".")) ?? null;
    out.set(id, found);
  }
  return out;
}
