"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { friendly, settingsAccount } from "@/lib/services/settings-account";

/**
 * The account's own document types (Customize > Documents). These drive the
 * required-documents checklist on every deal. A type can be removed only
 * while no uploaded document uses it.
 */
const PAGE = "/trakkt/settings/documents";
const SIDES = ["all", "buyer", "seller"];

function back(error?: string): never {
  revalidatePath("/trakkt", "layout");
  redirect(error ? `${PAGE}?error=${encodeURIComponent(error)}` : PAGE);
}

function fields(form: FormData) {
  const name = String(form.get("name") ?? "")
    .trim()
    .slice(0, 160);
  if (!name) back("Enter a document name.");
  const category =
    String(form.get("category") ?? "")
      .trim()
      .slice(0, 80) || "General";
  const side = String(form.get("client_type") ?? "all");
  return {
    name,
    category,
    client_type: SIDES.includes(side) ? side : "all",
    required: form.get("required") === "1",
  };
}

export async function addDocType(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const { error } = await supabase.from("document_types").insert({
    account_id: accountId,
    account_path: "", // set by the database
    ...fields(form),
  });
  if (error) back(friendly(error.message));
  back();
}

export async function updateDocType(form: FormData) {
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("document_types")
    .update(fields(form))
    .eq("id", String(form.get("id")));
  if (error) back(friendly(error.message));
  back();
}

export async function toggleDocRequired(form: FormData) {
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("document_types")
    .update({ required: form.get("required") === "1" })
    .eq("id", String(form.get("id")));
  if (error) back(friendly(error.message));
  back();
}

export async function removeDocType(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await requireSupabase();
  const { count } = await supabase
    .from("transaction_documents")
    .select("id", { count: "exact", head: true })
    .eq("document_type_id", id);
  if (count)
    back(`${count} uploaded documents use that type. It can't be removed.`);
  const { error } = await supabase.from("document_types").delete().eq("id", id);
  if (error) back(friendly(error.message));
  back();
}
