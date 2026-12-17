"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { friendly, settingsAccount } from "@/lib/services/settings-account";

/**
 * P9: the account's own lead sources and lost reasons. Lead sources are
 * archived, never deleted (people and deals point at them). A lost reason
 * can be removed only while no deal uses it.
 */
const PAGE = "/trakkt/settings/lists";

function name(form: FormData) {
  const v = String(form.get("name") ?? "").trim();
  if (!v) throw new Error("Enter a name.");
  return v.slice(0, 120);
}

function done(): never {
  revalidatePath("/trakkt", "layout");
  revalidatePath("/pulse", "layout");
  redirect(PAGE);
}

export async function addLeadSource(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const group = String(form.get("group_name") ?? "").trim() || null;
  const { error } = await supabase.from("lead_sources").insert({
    account_id: accountId,
    account_path: "", // set by the database
    name: name(form),
    group_name: group,
  });
  if (error) throw new Error(friendly(error.message));
  done();
}

export async function updateLeadSource(form: FormData) {
  const supabase = await requireSupabase();
  const group = String(form.get("group_name") ?? "").trim() || null;
  const { error } = await supabase
    .from("lead_sources")
    .update({ name: name(form), group_name: group })
    .eq("id", String(form.get("id")));
  if (error) throw new Error(friendly(error.message));
  done();
}

export async function setLeadSourceArchived(form: FormData) {
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("lead_sources")
    .update({ archived: form.get("archived") === "true" })
    .eq("id", String(form.get("id")));
  if (error) throw new Error(friendly(error.message));
  done();
}

export async function addLostReason(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const { data: last } = await supabase
    .from("lost_reasons")
    .select("sort_order")
    .eq("account_id", accountId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const { error } = await supabase.from("lost_reasons").insert({
    account_id: accountId,
    account_path: "",
    name: name(form),
    sort_order: (last?.[0]?.sort_order ?? 0) + 1,
  });
  if (error) throw new Error(friendly(error.message));
  done();
}

export async function renameLostReason(form: FormData) {
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("lost_reasons")
    .update({ name: name(form) })
    .eq("id", String(form.get("id")));
  if (error) throw new Error(friendly(error.message));
  done();
}

export async function moveLostReason(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const dir = form.get("dir") === "up" ? -1 : 1;
  const { data: me } = await supabase
    .from("lost_reasons")
    .select("account_id")
    .eq("id", id)
    .single();
  if (!me) return;
  const { data: rows } = await supabase
    .from("lost_reasons")
    .select("id")
    .eq("account_id", me.account_id)
    .order("sort_order")
    .order("name");
  const ids = (rows ?? []).map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  for (let k = 0; k < ids.length; k++) {
    const { error } = await supabase
      .from("lost_reasons")
      .update({ sort_order: k + 1 })
      .eq("id", ids[k]);
    if (error) throw new Error(friendly(error.message));
  }
  done();
}

export async function removeLostReason(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const { count } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("lost_reason_id", id);
  if (count)
    redirect(
      `${PAGE}?error=${encodeURIComponent(`That reason is on ${count} deal${count === 1 ? "" : "s"}. Rename it instead.`)}`,
    );
  const { error } = await supabase.from("lost_reasons").delete().eq("id", id);
  if (error) throw new Error(friendly(error.message));
  done();
}
