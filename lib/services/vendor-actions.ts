"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { parseDealVendorRole, parseVendorForm } from "@/lib/vendors";

/**
 * Vendor directory and vendors on a deal (Trakkt T8).
 *
 * Row Level Security is the backstop (writes need trakkt.use on the row's
 * account). This layer also checks, before every write, that the deal and
 * the vendor are ones the signed-in person can see and that they sit in the
 * person's own accounts. Account ids are never taken from the form: a new
 * vendor goes to the person's team, and a deal link takes the deal's account.
 * Vendors are archived, never deleted. Removing a vendor from a deal deletes
 * only the link row.
 */

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

const PAGE = "/trakkt/settings/vendors";

function back(params: Record<string, string>): never {
  redirect(`${PAGE}?${new URLSearchParams(params).toString()}`);
}

function friendly(message: string) {
  if (/row-level security|permission denied/i.test(message))
    return "You do not have permission to change vendors for this team.";
  if (/duplicate key|unique/i.test(message))
    return "That vendor is already on this deal in that role.";
  return "Something went wrong saving that. Please try again.";
}

/** Account a new vendor belongs to: first team, else first non-individual. */
async function vendorAccount(supabase: Supabase) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Please sign in again.");
  const { data } = await supabase
    .from("account_memberships")
    .select("account_id, account:accounts(account_type)")
    .eq("user_id", auth.user.id)
    .eq("status", "active")
    .returns<
      { account_id: string; account: { account_type: string } | null }[]
    >();
  const rows = data ?? [];
  const pick =
    rows.find((m) => m.account?.account_type === "team") ??
    rows.find((m) => m.account?.account_type !== "individual") ??
    rows[0];
  return pick?.account_id ?? null;
}

export async function createVendor(form: FormData) {
  const parsed = parseVendorForm(form);
  if (!parsed.ok) back({ error: parsed.error, new: "1" });
  const supabase = await requireSupabase();
  const accountId = await vendorAccount(supabase);
  if (!accountId) back({ error: "You are not on a team yet." });
  const { error } = await supabase.from("vendors").insert({
    ...parsed.value,
    account_id: accountId,
    account_path: "", // set by the database
  });
  if (error) back({ error: friendly(error.message), new: "1" });
  revalidatePath(PAGE);
  back({ saved: "1" });
}

/** Loads a vendor the person can see and that belongs to their own accounts. */
async function ownVendor(supabase: Supabase, id: string) {
  const [{ data }, mine] = await Promise.all([
    supabase
      .from("vendors")
      .select("id, account_id, category, archived")
      .eq("id", id)
      .maybeSingle<{
        id: string;
        account_id: string;
        category: string;
        archived: boolean;
      }>(),
    myAccountIds(supabase),
  ]);
  return data && mine.includes(data.account_id) ? data : null;
}

export async function updateVendor(form: FormData) {
  const id = String(form.get("id") ?? "");
  const parsed = parseVendorForm(form);
  if (!parsed.ok) back({ error: parsed.error, edit: id });
  const supabase = await requireSupabase();
  if (!(await ownVendor(supabase, id))) back({ error: "Vendor not found." });
  const { data, error } = await supabase
    .from("vendors")
    .update(parsed.value)
    .eq("id", id)
    .select("id");
  if (error) back({ error: friendly(error.message), edit: id });
  if (!data?.length) back({ error: friendly("permission denied"), edit: id });
  revalidatePath(PAGE);
  revalidatePath("/trakkt", "layout");
  back({ saved: "1" });
}

export async function setVendorArchived(form: FormData) {
  const id = String(form.get("id") ?? "");
  const archived = form.get("archived") === "true";
  const supabase = await requireSupabase();
  if (!(await ownVendor(supabase, id))) back({ error: "Vendor not found." });
  const { data, error } = await supabase
    .from("vendors")
    .update({ archived })
    .eq("id", id)
    .select("id");
  if (error || !data?.length)
    back({ error: friendly(error?.message ?? "permission denied") });
  revalidatePath(PAGE);
  back(archived ? { archived: "1" } : { saved: "1" });
}

// ---------- Vendors on a deal ----------

export async function addVendorToDeal(form: FormData) {
  const transactionId = String(form.get("transaction_id") ?? "");
  const vendorId = String(form.get("vendor_id") ?? "");
  if (!transactionId || !vendorId) return;
  const supabase = await requireSupabase();
  const [{ data: deal }, vendor, mine] = await Promise.all([
    supabase
      .from("transactions")
      .select("account_id")
      .eq("id", transactionId)
      .maybeSingle<{ account_id: string }>(),
    ownVendor(supabase, vendorId),
    myAccountIds(supabase),
  ]);
  if (!deal || !mine.includes(deal.account_id))
    throw new Error("Deal not found.");
  if (!vendor || vendor.archived) throw new Error("Vendor not found.");
  const { error } = await supabase.from("transaction_vendors").insert({
    account_id: deal.account_id,
    account_path: "", // set by the database
    transaction_id: transactionId,
    vendor_id: vendorId,
    role: parseDealVendorRole(form.get("role"), vendor.category),
  });
  if (error) throw new Error(friendly(error.message));
  revalidatePath(`/trakkt/${transactionId}`);
}

export async function removeVendorFromDeal(form: FormData) {
  const id = String(form.get("id") ?? "");
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("transaction_vendors")
    .delete()
    .eq("id", id)
    .select("transaction_id");
  if (error) throw new Error(friendly(error.message));
  if (!data?.length) throw new Error(friendly("permission denied"));
  revalidatePath(`/trakkt/${data[0].transaction_id}`);
}
