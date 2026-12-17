"use server";

import { revalidatePath } from "next/cache";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { redirect } from "next/navigation";
import { loggedAt } from "@/lib/logged-at";
import { applyCustomValues } from "@/lib/custom-values";

const LOG_KINDS = ["note", "call", "text", "email", "meeting", "showing"];

export async function addContactNote(formData: FormData) {
  const contactId = String(formData.get("contact_id"));
  const body = String(formData.get("body") || "").trim();
  if (!body) return;
  // P7: log a call, text, email, meeting or showing that happened, or a note.
  const kindRaw = String(formData.get("kind") || "note");
  const kind = LOG_KINDS.includes(kindRaw) ? kindRaw : "note";
  const supabase = await requireSupabase();
  const [{ data: contact }, { data: auth }] = await Promise.all([
    supabase
      .from("contacts")
      .select("account_id, account:accounts(timezone)")
      .eq("id", contactId)
      .single<{ account_id: string; account: { timezone: string } | null }>(),
    supabase.auth.getUser(),
  ]);
  if (!contact) throw new Error("Contact not found");
  // When it happened, read in the account's time zone; blank or future is now.
  const occurredAt = loggedAt(
    String(formData.get("when") || ""),
    contact.account?.timezone || "America/Chicago",
  );
  const { error } = await supabase.from("activities").insert({
    account_id: contact.account_id,
    account_path: "", // set by the database
    contact_id: contactId,
    user_id: auth.user?.id,
    kind,
    body,
    occurred_at: occurredAt.toISOString(),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/pulse/${contactId}`);
}

// P11: the account's own fields on a person, stored in contacts.custom.
export async function saveContactFields(form: FormData) {
  const id = String(form.get("contact_id"));
  const supabase = await requireSupabase();
  const { data: contact, error: readErr } = await supabase
    .from("contacts")
    .select("custom")
    .eq("id", id)
    .single<{ custom: Record<string, unknown> | null }>();
  if (readErr || !contact) throw new Error("Contact not found.");
  const custom = applyCustomValues(
    contact.custom ?? {},
    form,
    String(form.get("keys") ?? ""),
  );
  const { error } = await supabase
    .from("contacts")
    .update({ custom })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/pulse/${id}`);
  redirect(`/pulse/${id}#fields`);
}
