"use server";

import { revalidatePath } from "next/cache";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds, myTeamMembers } from "@/lib/services/my-accounts";
import { pickWatcher } from "@/lib/watchers";

/**
 * Watchers on a deal (Trakkt T16). Row Level Security is the backstop
 * (writes need trakkt.use on the deal's account). This layer also checks the
 * deal is in the person's own accounts and that the person being added is on
 * one of their teams. The account id always comes from the deal, never the
 * form. Removing a watcher deletes only that link row.
 */

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

async function ownDeal(supabase: Supabase, id: string) {
  const [{ data }, mine] = await Promise.all([
    supabase
      .from("transactions")
      .select("account_id")
      .eq("id", id)
      .maybeSingle<{ account_id: string }>(),
    myAccountIds(supabase),
  ]);
  if (!data || !mine.includes(data.account_id))
    throw new Error("Deal not found.");
  return { accountId: data.account_id, accountIds: mine };
}

export async function addWatcher(form: FormData) {
  const transactionId = String(form.get("transaction_id") ?? "");
  const supabase = await requireSupabase();
  const { accountId, accountIds } = await ownDeal(supabase, transactionId);
  const members = await myTeamMembers(supabase, accountIds);
  const userId = pickWatcher(form.get("user_id"), members);
  if (!userId) throw new Error("Pick someone on your team.");
  const { error } = await supabase.from("transaction_watchers").insert({
    account_id: accountId,
    account_path: "", // set by the database
    transaction_id: transactionId,
    user_id: userId,
  });
  if (error && !/duplicate key|unique/i.test(error.message))
    throw new Error(
      /row-level security|permission denied/i.test(error.message)
        ? "You do not have permission to change watchers on this deal."
        : "Something went wrong. Please try again.",
    );
  revalidatePath(`/trakkt/${transactionId}`);
}

export async function removeWatcher(form: FormData) {
  const id = String(form.get("id") ?? "");
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("transaction_watchers")
    .delete()
    .eq("id", id)
    .select("transaction_id");
  if (error || !data?.length)
    throw new Error(
      "You do not have permission to change watchers on this deal.",
    );
  revalidatePath(`/trakkt/${data[0].transaction_id}`);
}
