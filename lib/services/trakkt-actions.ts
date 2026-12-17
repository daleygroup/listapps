"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { runTaskTriggers, triggerState } from "@/lib/services/task-list-apply";

const STATUSES = [
  "pipeline",
  "appointment_met",
  "signed",
  "live_listing",
  "pending",
  "closed",
  "expired",
  "lost",
];

export async function updateDeal(formData: FormData) {
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  const stageId = String(formData.get("stage_id") || "") || null;
  if (!STATUSES.includes(status)) return;
  const supabase = await requireSupabase();
  const triggerBefore = await triggerState(supabase, id);

  // Sisu rule (AI Brain doc 02): a deal reaches the final stage only when
  // every task is done or marked not needed. "Final" is the last stage in
  // the account's own order, never a hardcoded name.
  if (stageId) {
    const { data: deal } = await supabase
      .from("transactions")
      .select("account_id, stage_id")
      .eq("id", id)
      .single();
    if (deal && deal.stage_id !== stageId) {
      const { data: last } = await supabase
        .from("pipeline_stages")
        .select("id, name")
        .eq("account_id", deal.account_id)
        .order("sort_order", { ascending: false })
        .limit(1);
      if (last?.[0]?.id === stageId) {
        const { count } = await supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .eq("transaction_id", id)
          .in("status", ["to_do", "waiting"]);
        if (count) {
          const msg = `This deal still has ${count} open task${count === 1 ? "" : "s"}. Mark each one done or not needed before moving it to ${last[0].name}.`;
          redirect(`/trakkt/${id}?error=${encodeURIComponent(msg)}`);
        }
      }
    }
  }

  const { error } = await supabase
    .from("transactions")
    .update({ status, stage_id: stageId })
    .eq("id", id);
  if (error) throw new Error(error.message);
  // T4: task lists whose stage or status trigger was reached start now.
  if (await runTaskTriggers(supabase, id, triggerBefore))
    revalidatePath("/trakkt/tasks");
  revalidatePath(`/trakkt/${id}`);
  revalidatePath("/trakkt");
}

export async function addNote(formData: FormData) {
  const transactionId = String(formData.get("transaction_id"));
  const body = String(formData.get("body") || "").trim();
  if (!body) return;
  const supabase = await requireSupabase();
  const [{ data: deal }, { data: auth }] = await Promise.all([
    supabase
      .from("transactions")
      .select("account_id")
      .eq("id", transactionId)
      .single(),
    supabase.auth.getUser(),
  ]);
  if (!deal) throw new Error("Deal not found");
  const { error } = await supabase.from("activities").insert({
    account_id: deal.account_id,
    account_path: "", // set by the database
    transaction_id: transactionId,
    user_id: auth.user?.id,
    kind: "note",
    body,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${transactionId}`);
}

export async function setTaskStatus(formData: FormData) {
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!["to_do", "waiting", "done", "not_needed"].includes(status)) return;
  const supabase = await requireSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const done = status === "done";
  const { data, error } = await supabase
    .from("tasks")
    .update({
      status,
      completed_at: done ? new Date().toISOString() : null,
      completed_by_user_id: done ? auth.user?.id : null,
    })
    .eq("id", id)
    .select("transaction_id, contact_id")
    .single();
  if (error) throw new Error(error.message);
  if (data?.transaction_id) revalidatePath(`/trakkt/${data.transaction_id}`);
  if (data?.contact_id) revalidatePath(`/pulse/${data.contact_id}`);
  revalidatePath("/trakkt/tasks");
  revalidatePath("/pulse/tasks");
}
