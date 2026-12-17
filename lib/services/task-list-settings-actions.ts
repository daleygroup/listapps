"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { friendly, settingsAccount } from "@/lib/services/settings-account";
import { parseTrigger } from "@/lib/task-list-settings";

/**
 * Customize > Task lists. Lists and their tasks are the account's own setup.
 * Nothing is deleted: a list or task that is no longer wanted is archived,
 * so tasks already on deals keep their history.
 */
const PAGE = "/trakkt/settings/tasks";
const SIDES = ["all", "buyer", "seller"];

function back(path: string, error?: string): never {
  revalidatePath("/trakkt", "layout");
  redirect(error ? `${path}?error=${encodeURIComponent(error)}` : path);
}

function side(form: FormData) {
  const v = String(form.get("applies_to") ?? "all");
  return SIDES.includes(v) ? v : "all";
}

function text(form: FormData, key: string, max: number) {
  return String(form.get(key) ?? "")
    .trim()
    .slice(0, max);
}

export async function addTaskList(form: FormData) {
  const name = text(form, "name", 160);
  if (!name) back(PAGE, "Enter a list name.");
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const { data, error } = await supabase
    .from("task_lists")
    .insert({
      account_id: accountId,
      account_path: "", // set by the database
      name,
      applies_to: side(form),
      ...parseTrigger(form.get("trigger")),
    })
    .select("id")
    .single();
  if (error) back(PAGE, friendly(error.message));
  back(`${PAGE}/${data.id}`);
}

export async function updateTaskList(form: FormData) {
  const id = String(form.get("id"));
  const name = text(form, "name", 160);
  if (!name) back(`${PAGE}/${id}`, "Enter a list name.");
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("task_lists")
    .update({
      name,
      description: text(form, "description", 2000) || null,
      applies_to: side(form),
      ...parseTrigger(form.get("trigger")),
    })
    .eq("id", id);
  if (error) back(`${PAGE}/${id}`, friendly(error.message));
  back(`${PAGE}/${id}`);
}

export async function setTaskListArchived(form: FormData) {
  const id = String(form.get("id"));
  const archived = form.get("archived") === "1";
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("task_lists")
    .update({ archived })
    .eq("id", id);
  if (error) back(`${PAGE}/${id}`, friendly(error.message));
  back(archived ? PAGE : `${PAGE}/${id}`);
}

function templateFields(form: FormData, listId: string) {
  const name = text(form, "name", 300);
  if (!name) back(`${PAGE}/${listId}`, "Enter a task name.");
  const anchor = text(form, "due_anchor", 120) || null;
  const days = Number(form.get("due_days"));
  const n = Number.isFinite(days)
    ? Math.min(Math.abs(Math.round(days)), 3650)
    : 0;
  const offset = form.get("due_when") === "before" ? -n : n;
  return {
    name,
    description: text(form, "description", 4000) || null,
    applies_to: side(form),
    due_anchor: anchor,
    due_offset_days: anchor ? offset : null,
  };
}

export async function addTaskTemplate(form: FormData) {
  const listId = String(form.get("task_list_id"));
  const supabase = await requireSupabase();
  const { data: list } = await supabase
    .from("task_lists")
    .select("account_id")
    .eq("id", listId)
    .single();
  if (!list) back(PAGE, "List not found.");
  const { data: last } = await supabase
    .from("task_templates")
    .select("sort_order")
    .eq("task_list_id", listId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("task_templates").insert({
    account_id: list.account_id,
    account_path: "", // set by the database
    task_list_id: listId,
    task_type: "task",
    sort_order: (last?.sort_order ?? 0) + 1,
    ...templateFields(form, listId),
  });
  if (error) back(`${PAGE}/${listId}`, friendly(error.message));
  back(`${PAGE}/${listId}`);
}

export async function updateTaskTemplate(form: FormData) {
  const listId = String(form.get("task_list_id"));
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("task_templates")
    .update(templateFields(form, listId))
    .eq("id", String(form.get("id")));
  if (error) back(`${PAGE}/${listId}`, friendly(error.message));
  back(`${PAGE}/${listId}`);
}

export async function archiveTaskTemplate(form: FormData) {
  const listId = String(form.get("task_list_id"));
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("task_templates")
    .update({ archived: true })
    .eq("id", String(form.get("id")));
  if (error) back(`${PAGE}/${listId}`, friendly(error.message));
  back(`${PAGE}/${listId}`);
}

export async function moveTaskTemplate(form: FormData) {
  const listId = String(form.get("task_list_id"));
  const id = String(form.get("id"));
  const up = form.get("dir") === "up";
  const supabase = await requireSupabase();
  const { data: all } = await supabase
    .from("task_templates")
    .select("id")
    .eq("task_list_id", listId)
    .eq("archived", false)
    .order("sort_order")
    .order("created_at");
  const ids = (all ?? []).map((t) => t.id);
  const at = ids.indexOf(id);
  const to = at + (up ? -1 : 1);
  if (at < 0 || to < 0 || to >= ids.length) back(`${PAGE}/${listId}`);
  [ids[at], ids[to]] = [ids[to], ids[at]];
  for (const [i, tid] of ids.entries()) {
    const { error } = await supabase
      .from("task_templates")
      .update({ sort_order: i + 1 })
      .eq("id", tid);
    if (error) back(`${PAGE}/${listId}`, friendly(error.message));
  }
  back(`${PAGE}/${listId}`);
}
