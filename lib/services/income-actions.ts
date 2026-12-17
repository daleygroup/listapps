"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";

/**
 * Saves the account's income settings (D-022): default buyer percent and
 * which of its own custom fields hold the listing and buyer agent percents.
 * Goes to the person's team (else their first non-individual account). RLS
 * needs trakkt.configure, so only owners and admins can save.
 */

const PAGE = "/trakkt/settings/income";

function back(params: Record<string, string>): never {
  redirect(`${PAGE}?${new URLSearchParams(params).toString()}`);
}

export async function saveIncomeSettings(form: FormData) {
  const supabase = await requireSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) back({ error: "Please sign in again." });
  const { data } = await supabase
    .from("account_memberships")
    .select("account_id, account:accounts(account_type)")
    .eq("user_id", auth.user.id)
    .eq("status", "active")
    .returns<
      { account_id: string; account: { account_type: string } | null }[]
    >();
  const rows = data ?? [];
  const accountId = (
    rows.find((m) => m.account?.account_type === "team") ??
    rows.find((m) => m.account?.account_type !== "individual") ??
    rows[0]
  )?.account_id;
  if (!accountId) back({ error: "You are not on a team yet." });

  const raw = String(form.get("default_buyer_percent") ?? "")
    .replace(/[%\s]/g, "")
    .trim();
  const pct = raw === "" ? null : Number(raw);
  if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 100))
    back({ error: "The buyer percent must be a number from 0 to 100." });
  const field = (k: string) => {
    const v = String(form.get(k) ?? "")
      .trim()
      .slice(0, 120);
    return v === "" ? null : v;
  };

  const { error } = await supabase.from("income_settings").upsert(
    {
      account_id: accountId,
      account_path: "",
      default_buyer_percent: pct,
      listing_percent_field: field("listing_percent_field"),
      buyer_percent_field: field("buyer_percent_field"),
    },
    { onConflict: "account_id" },
  );
  if (error)
    back({
      error: /row-level security|permission denied/i.test(error.message)
        ? "Only owners and admins can change income settings."
        : "Something went wrong saving that. Please try again.",
    });
  revalidatePath(PAGE);
  revalidatePath("/trakkt/dashboard/income");
  back({ saved: "1" });
}
