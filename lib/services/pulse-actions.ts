"use server";

import { revalidatePath } from "next/cache";
import { requireSupabase } from "@/lib/auth/supabase-server";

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
    supabase.from("contacts").select("account_id").eq("id", contactId).single(),
    supabase.auth.getUser(),
  ]);
  if (!contact) throw new Error("Contact not found");
  const { error } = await supabase.from("activities").insert({
    account_id: contact.account_id,
    account_path: "", // set by the database
    contact_id: contactId,
    user_id: auth.user?.id,
    kind,
    body,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/pulse/${contactId}`);
}
