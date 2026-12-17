"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { friendly, settingsAccount } from "@/lib/services/settings-account";

/**
 * The account's own transaction stages (Customize > Stages). Renaming a
 * stage also renames it in every task list that starts on that stage, so
 * those lists keep starting. A stage can be removed only while no
 * transaction is in it.
 */
const PAGE = "/trakkt/settings/stages";
const SIDES = ["all", "buyer", "seller"];

function back(error?: string): never {
  revalidatePath("/trakkt", "layout");
  redirect(error ? `${PAGE}?error=${encodeURIComponent(error)}` : PAGE);
}

function stageName(form: FormData) {
  const v = String(form.get("name") ?? "").trim();
  if (!v) back("Enter a stage name.");
  return v.slice(0, 120);
}

function side(form: FormData) {
  const v = String(form.get("applies_to") ?? "all");
  return SIDES.includes(v) ? v : "all";
}

export async function addStage(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const { data: last } = await supabase
    .from("pipeline_stages")
    .select("sort_order")
    .eq("account_id", accountId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("pipeline_stages").insert({
    account_id: accountId,
    account_path: "", // set by the database
    name: stageName(form),
    applies_to: side(form),
    is_terminal: form.get("is_terminal") === "1",
    sort_order: (last?.sort_order ?? 0) + 1,
  });
  if (error) back(friendly(error.message));
  back();
}

export async function updateStage(form: FormData) {
  const id = String(form.get("id"));
  const name = stageName(form);
  const supabase = await requireSupabase();
  const { data: old } = await supabase
    .from("pipeline_stages")
    .select("name, account_id")
    .eq("id", id)
    .single();
  if (!old) back("Stage not found.");
  const { error } = await supabase
    .from("pipeline_stages")
    .update({
      name,
      applies_to: side(form),
      is_terminal: form.get("is_terminal") === "1",
    })
    .eq("id", id);
  if (error) back(friendly(error.message));
  if (old.name !== name) {
    const { error: listErr } = await supabase
      .from("task_lists")
      .update({ trigger_value: name })
      .eq("account_id", old.account_id)
      .eq("trigger_type", "stage")
      .eq("trigger_value", old.name);
    if (listErr) back(friendly(listErr.message));
  }
  back();
}

export async function moveStage(form: FormData) {
  const id = String(form.get("id"));
  const up = form.get("dir") === "up";
  const supabase = await requireSupabase();
  const { data: me } = await supabase
    .from("pipeline_stages")
    .select("id, account_id")
    .eq("id", id)
    .single();
  if (!me) back("Stage not found.");
  const { data: all } = await supabase
    .from("pipeline_stages")
    .select("id")
    .eq("account_id", me.account_id)
    .order("sort_order")
    .order("name");
  const ids = (all ?? []).map((s) => s.id);
  const at = ids.indexOf(id);
  const to = at + (up ? -1 : 1);
  if (at < 0 || to < 0 || to >= ids.length) back();
  [ids[at], ids[to]] = [ids[to], ids[at]];
  // Renumber 1..n so the order is always clean.
  for (const [i, sid] of ids.entries()) {
    const { error } = await supabase
      .from("pipeline_stages")
      .update({ sort_order: i + 1 })
      .eq("id", sid);
    if (error) back(friendly(error.message));
  }
  back();
}

export async function removeStage(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await requireSupabase();
  const { count } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("stage_id", id);
  if (count) back(`That stage has ${count} deals in it. Move them first.`);
  const { error } = await supabase
    .from("pipeline_stages")
    .delete()
    .eq("id", id);
  if (error) back(friendly(error.message));
  back();
}
