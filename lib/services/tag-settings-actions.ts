"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { friendly, settingsAccount } from "@/lib/services/settings-account";
import { cleanTagName } from "@/lib/deal-tags";

/**
 * The account's own deal tags (Customize > Tags). A tag can be removed only
 * while no deal carries it, so removing one never strips deals silently.
 */
const PAGE = "/trakkt/settings/tags";

function back(error?: string): never {
  revalidatePath("/trakkt", "layout");
  redirect(error ? `${PAGE}?error=${encodeURIComponent(error)}` : PAGE);
}

function fields(form: FormData) {
  const name = cleanTagName(form.get("name"));
  if (!name) back("Enter a tag name.");
  const c = String(form.get("color") ?? "");
  return { name, color: /^#[0-9a-fA-F]{6}$/.test(c) ? c : null };
}

export async function addTag(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const { error } = await supabase.from("transaction_tags").insert({
    account_id: accountId,
    account_path: "", // set by the database
    ...fields(form),
  });
  if (error) back(friendly(error.message));
  back();
}

export async function updateTag(form: FormData) {
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("transaction_tags")
    .update(fields(form))
    .eq("id", String(form.get("id")));
  if (error) back(friendly(error.message));
  back();
}

export async function removeTag(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await requireSupabase();
  const { count } = await supabase
    .from("transaction_tag_links")
    .select("tag_id", { count: "exact", head: true })
    .eq("tag_id", id);
  if (count) back(`${count} deals have that tag. Take it off them first.`);
  const { error } = await supabase
    .from("transaction_tags")
    .delete()
    .eq("id", id);
  if (error) back(friendly(error.message));
  back();
}
