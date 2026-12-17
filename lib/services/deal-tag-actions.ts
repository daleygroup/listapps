"use server";

import { revalidatePath } from "next/cache";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { cleanTagName, findTag } from "@/lib/deal-tags";

/**
 * Tags on a deal (Trakkt T15). Anyone who works the deal can add or remove
 * one of the team's tags (trakkt.use). Creating a brand-new tag is setup,
 * so the database allows it only for owners and admins (trakkt.configure);
 * everyone else gets a plain message. Account ids come from the deal, never
 * the form. Removing a tag from a deal deletes only that link row; the tag
 * itself stays.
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

const denied = (m: string) => /row-level security|permission denied/i.test(m);

export async function addTagToDeal(form: FormData) {
  const transactionId = String(form.get("transaction_id") ?? "");
  const supabase = await requireSupabase();
  const { accountId, accountIds } = await ownDeal(supabase, transactionId);
  const { data: tags } = await supabase
    .from("transaction_tags")
    .select("id, name")
    .in("account_id", accountIds);
  const all = tags ?? [];

  let tagId = String(form.get("tag_id") ?? "");
  if (tagId && !all.some((t) => t.id === tagId))
    throw new Error("Tag not found.");
  if (!tagId) {
    const name = cleanTagName(form.get("new_tag"));
    if (!name) return;
    const existing = findTag(all, name);
    if (existing) tagId = existing.id;
    else {
      const { data, error } = await supabase
        .from("transaction_tags")
        .insert({ account_id: accountId, account_path: "", name })
        .select("id")
        .single();
      if (error)
        throw new Error(
          denied(error.message)
            ? "Only an owner or admin can create a new tag. Pick one from the list."
            : "Something went wrong. Please try again.",
        );
      tagId = data.id;
    }
  }

  const { error } = await supabase.from("transaction_tag_links").insert({
    account_id: accountId,
    account_path: "", // set by the database
    transaction_id: transactionId,
    tag_id: tagId,
  });
  if (error && !/duplicate key|unique/i.test(error.message))
    throw new Error(
      denied(error.message)
        ? "You do not have permission to change tags on this deal."
        : "Something went wrong. Please try again.",
    );
  revalidatePath(`/trakkt/${transactionId}`);
  revalidatePath("/trakkt");
}

export async function removeTagFromDeal(form: FormData) {
  const id = String(form.get("id") ?? "");
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("transaction_tag_links")
    .delete()
    .eq("id", id)
    .select("transaction_id");
  if (error || !data?.length)
    throw new Error("You do not have permission to change tags on this deal.");
  revalidatePath(`/trakkt/${data[0].transaction_id}`);
  revalidatePath("/trakkt");
}
