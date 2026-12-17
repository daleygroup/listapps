"use server";

import { revalidatePath } from "next/cache";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { closeoutTodo } from "@/lib/closeout";

/**
 * P18: on a closed deal, update one client: add the missing year tags and,
 * for a buyer, set their address to the home they bought. Only what the
 * person ticked is changed.
 */
export async function closeoutContact(form: FormData) {
  const dealId = String(form.get("transaction_id"));
  const contactId = String(form.get("contact_id"));
  const supabase = await requireSupabase();
  const [{ data: deal }, { data: person }] = await Promise.all([
    supabase
      .from("transactions")
      .select(
        "side, closed_date, address_line1, address_line2, city, state, postal_code",
      )
      .eq("id", dealId)
      .single(),
    supabase
      .from("contacts")
      .select("address_line1, address_line2, city, state, postal_code, tags")
      .eq("id", contactId)
      .single(),
  ]);
  if (!deal || !person) throw new Error("Not found.");
  const todo = closeoutTodo(deal, person);
  const update: Record<string, unknown> = {};
  if (form.get("tags") === "1" && todo.tags.length)
    update.tags = [...(person.tags ?? []), ...todo.tags];
  if (form.get("address") === "1" && todo.address) {
    update.address_line1 = deal.address_line1;
    update.address_line2 = deal.address_line2;
    update.city = deal.city;
    update.state = deal.state;
    update.postal_code = deal.postal_code;
  }
  if (Object.keys(update).length) {
    const { error } = await supabase
      .from("contacts")
      .update(update)
      .eq("id", contactId);
    if (error) throw new Error(error.message);
  }
  revalidatePath(`/trakkt/${dealId}`);
  revalidatePath(`/pulse/${contactId}`);
}
