import type { requireSupabase } from "@/lib/auth/supabase-server";

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

/** The account whose Customize settings the signed-in person edits. */
export async function settingsAccount(supabase: Supabase) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Please sign in again.");
  const { data } = await supabase
    .from("account_memberships")
    .select("account_id, role, account:accounts(account_type)")
    .eq("user_id", auth.user.id)
    .eq("status", "active")
    .returns<
      {
        account_id: string;
        role: string;
        account: { account_type: string } | null;
      }[]
    >();
  const rows = data ?? [];
  const pick =
    rows.find((m) => m.account?.account_type === "team") ??
    rows.find((m) => m.account?.account_type !== "individual") ??
    rows[0];
  if (!pick) throw new Error("You are not on a team yet.");
  return pick.account_id;
}

export function friendly(message: string) {
  if (/row-level security|permission denied/i.test(message))
    return "Only an owner or admin can change fields and forms.";
  if (/duplicate key|unique/i.test(message))
    return "That name is already used. Pick another.";
  return message;
}
