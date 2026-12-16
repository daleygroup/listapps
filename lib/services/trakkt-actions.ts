"use server";

import { revalidatePath } from "next/cache";
import { requireSupabase } from "@/lib/auth/supabase-server";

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
  const { error } = await supabase
    .from("transactions")
    .update({ status, stage_id: stageId })
    .eq("id", id);
  if (error) throw new Error(error.message);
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
}
