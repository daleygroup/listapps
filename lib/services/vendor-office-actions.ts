"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { parseOfficeForm, parsePersonExtras } from "@/lib/vendor-offices";
import { tidyCategory } from "@/lib/vendors";

/**
 * Vendor offices, their people, role sets, and adding an office or a lead
 * person's team to a deal (D-021). Row Level Security is the backstop; this
 * layer also checks every row is in the person's own accounts, never takes
 * an account id from a form, and never deletes (offices and roles are
 * archived; removing someone from a deal removes only the link).
 */

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

const BASE = "/trakkt/settings/vendors";

function go(path: string, params: Record<string, string> = {}): never {
  const q = new URLSearchParams(params).toString();
  redirect(q ? `${path}?${q}` : path);
}

function friendly(message: string) {
  if (/row-level security|permission denied/i.test(message))
    return "You do not have permission to change this for your team.";
  if (/duplicate key|unique/i.test(message))
    return "There is already one with that name.";
  if (/another account|work with themselves/i.test(message)) return message;
  return "Something went wrong saving that. Please try again.";
}

async function homeAccount(supabase: Supabase) {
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

async function ownOffice(supabase: Supabase, id: string) {
  const [{ data }, mine] = await Promise.all([
    supabase
      .from("vendor_companies")
      .select("id, account_id, name, kind")
      .eq("id", id)
      .maybeSingle<{
        id: string;
        account_id: string;
        name: string;
        kind: string | null;
      }>(),
    myAccountIds(supabase),
  ]);
  return data && mine.includes(data.account_id) ? data : null;
}

// ---------- Offices ----------

export async function createOffice(form: FormData) {
  const parsed = parseOfficeForm(form);
  if (!parsed.ok) go(`${BASE}/offices`, { error: parsed.error, new: "1" });
  const supabase = await requireSupabase();
  const accountId = await homeAccount(supabase);
  if (!accountId)
    go(`${BASE}/offices`, { error: "You are not on a team yet." });
  const { data, error } = await supabase
    .from("vendor_companies")
    .insert({ ...parsed.value, account_id: accountId, account_path: "" })
    .select("id")
    .single();
  if (error || !data)
    go(`${BASE}/offices`, {
      error: friendly(error?.message ?? ""),
      new: "1",
    });
  revalidatePath(`${BASE}/offices`);
  go(`${BASE}/offices/${data.id}`, { saved: "1" });
}

export async function updateOffice(form: FormData) {
  const id = String(form.get("id") ?? "");
  const parsed = parseOfficeForm(form);
  const page = `${BASE}/offices/${id}`;
  if (!parsed.ok) go(page, { error: parsed.error, edit: "1" });
  const supabase = await requireSupabase();
  if (!(await ownOffice(supabase, id)))
    go(`${BASE}/offices`, { error: "Office not found." });
  const { data, error } = await supabase
    .from("vendor_companies")
    .update(parsed.value)
    .eq("id", id)
    .select("id");
  if (error || !data?.length)
    go(page, {
      error: friendly(error?.message ?? "permission denied"),
      edit: "1",
    });
  revalidatePath(page);
  go(page, { saved: "1" });
}

export async function setOfficeArchived(form: FormData) {
  const id = String(form.get("id") ?? "");
  const archived = form.get("archived") === "true";
  const supabase = await requireSupabase();
  if (!(await ownOffice(supabase, id)))
    go(`${BASE}/offices`, { error: "Office not found." });
  const { error } = await supabase
    .from("vendor_companies")
    .update({ archived })
    .eq("id", id);
  if (error) go(`${BASE}/offices/${id}`, { error: friendly(error.message) });
  revalidatePath(`${BASE}/offices`);
  go(`${BASE}/offices/${id}`, { saved: "1" });
}

// ---------- People in an office ----------

/** Adds a new person to an office, or saves changes to one already there. */
export async function savePerson(form: FormData) {
  const officeId = String(form.get("office_id") ?? "");
  const personId = String(form.get("id") ?? "");
  const page = `${BASE}/offices/${officeId}`;
  const supabase = await requireSupabase();
  const office = await ownOffice(supabase, officeId);
  if (!office) go(`${BASE}/offices`, { error: "Office not found." });
  const contact_name = String(form.get("contact_name") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  if (!contact_name) go(page, { error: "Enter the person's name." });
  const email =
    String(form.get("email") ?? "")
      .trim()
      .toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    go(page, { error: "That email address does not look right." });
  const extras = parsePersonExtras(form);
  const row = {
    ...extras,
    company_id: office.id,
    contact_name,
    email,
    company_name: office.name,
    category: tidyCategory(office.kind || "Other"),
  };
  if (personId) {
    const mine = await myAccountIds(supabase);
    const { data: p } = await supabase
      .from("vendors")
      .select("account_id")
      .eq("id", personId)
      .maybeSingle<{ account_id: string }>();
    if (!p || !mine.includes(p.account_id))
      go(page, { error: "Person not found." });
    const { error } = await supabase
      .from("vendors")
      .update(row)
      .eq("id", personId);
    if (error) go(page, { error: friendly(error.message), person: personId });
  } else {
    const { error } = await supabase.from("vendors").insert({
      ...row,
      account_id: office.account_id,
      account_path: "",
    });
    if (error) go(page, { error: friendly(error.message), add: "1" });
  }
  revalidatePath(page);
  go(page, { saved: "1" });
}

/** Moves an existing person (already in the directory) into this office. */
export async function movePersonIntoOffice(form: FormData) {
  const officeId = String(form.get("office_id") ?? "");
  const personId = String(form.get("vendor_id") ?? "");
  const page = `${BASE}/offices/${officeId}`;
  const supabase = await requireSupabase();
  const office = await ownOffice(supabase, officeId);
  if (!office) go(`${BASE}/offices`, { error: "Office not found." });
  const { error } = await supabase
    .from("vendors")
    .update({ company_id: office.id })
    .eq("id", personId)
    .eq("account_id", office.account_id);
  if (error) go(page, { error: friendly(error.message) });
  revalidatePath(page);
  go(page, { saved: "1" });
}

/** Takes a person out of an office. They stay in the directory. */
export async function removePersonFromOffice(form: FormData) {
  const officeId = String(form.get("office_id") ?? "");
  const personId = String(form.get("id") ?? "");
  const page = `${BASE}/offices/${officeId}`;
  const supabase = await requireSupabase();
  if (!(await ownOffice(supabase, officeId))) go(`${BASE}/offices`);
  const { error } = await supabase
    .from("vendors")
    .update({ company_id: null, auto_add_to_deal: false })
    .eq("id", personId)
    .eq("company_id", officeId);
  if (error) go(page, { error: friendly(error.message) });
  revalidatePath(page);
  go(page, { saved: "1" });
}

// ---------- Role sets ----------

export async function addRole(form: FormData) {
  const kind = tidyCategory(String(form.get("vendor_kind") ?? "").slice(0, 60));
  const name = String(form.get("name") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  if (!kind || !name)
    go(`${BASE}/roles`, { error: "Enter a vendor type and a role." });
  const supabase = await requireSupabase();
  const accountId = await homeAccount(supabase);
  if (!accountId) go(`${BASE}/roles`, { error: "You are not on a team yet." });
  const { data: last } = await supabase
    .from("vendor_roles")
    .select("sort_order")
    .eq("account_id", accountId)
    .eq("vendor_kind", kind)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle<{ sort_order: number }>();
  const { error } = await supabase.from("vendor_roles").insert({
    account_id: accountId,
    account_path: "",
    vendor_kind: kind,
    name,
    sort_order: (last?.sort_order ?? 0) + 1,
  });
  if (error) go(`${BASE}/roles`, { error: friendly(error.message) });
  revalidatePath(`${BASE}/roles`);
  go(`${BASE}/roles`, { saved: "1" });
}

export async function renameRole(form: FormData) {
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  if (!name) go(`${BASE}/roles`, { error: "A role needs a name." });
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("vendor_roles")
    .update({ name })
    .eq("id", id)
    .in("account_id", await myAccountIds(supabase))
    .select("id");
  if (error || !data?.length)
    go(`${BASE}/roles`, {
      error: friendly(error?.message ?? "permission denied"),
    });
  revalidatePath(`${BASE}/roles`);
  go(`${BASE}/roles`, { saved: "1" });
}

export async function setRoleArchived(form: FormData) {
  const id = String(form.get("id") ?? "");
  const archived = form.get("archived") === "true";
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("vendor_roles")
    .update({ archived })
    .eq("id", id)
    .in("account_id", await myAccountIds(supabase))
    .select("id");
  if (error || !data?.length)
    go(`${BASE}/roles`, {
      error: friendly(error?.message ?? "permission denied"),
    });
  revalidatePath(`${BASE}/roles`);
  go(`${BASE}/roles`, { saved: "1" });
}

// ---------- Group imported vendors into offices ----------

/**
 * Creates the offices Joseph ticked on the grouping screen and puts the
 * ticked people in them. Each group posts g{n}_create, g{n}_name, g{n}_kind,
 * g{n}_phone and g{n}_m (person ids). Nothing else changes.
 */
export async function createOfficesFromGroups(form: FormData) {
  const page = `${BASE}/group`;
  const supabase = await requireSupabase();
  const mine = await myAccountIds(supabase);
  const count = Number(form.get("groups") ?? 0);
  let made = 0;
  for (let i = 0; i < Math.min(count, 500); i++) {
    if (form.get(`g${i}_create`) !== "on") continue;
    const name = String(form.get(`g${i}_name`) ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
    const kind = String(form.get(`g${i}_kind`) ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
    const phone =
      String(form.get(`g${i}_phone`) ?? "")
        .trim()
        .slice(0, 40) || null;
    const ids = form.getAll(`g${i}_m`).map(String).filter(Boolean);
    if (!name || ids.length === 0) continue;
    const { data: people } = await supabase
      .from("vendors")
      .select("id, account_id, company_id")
      .in("id", ids)
      .returns<
        { id: string; account_id: string; company_id: string | null }[]
      >();
    const loose = (people ?? []).filter(
      (p) => !p.company_id && mine.includes(p.account_id),
    );
    if (!loose.length) continue;
    const accountId = loose[0].account_id;
    const { data: office, error } = await supabase
      .from("vendor_companies")
      .insert({
        account_id: accountId,
        account_path: "",
        name,
        kind: kind ? tidyCategory(kind) : null,
        office_phone: phone,
      })
      .select("id")
      .single();
    if (error || !office)
      go(page, { error: `${name}: ${friendly(error?.message ?? "")}` });
    const update: Record<string, unknown> = { company_id: office.id };
    if (kind) update.category = tidyCategory(kind);
    const { error: linkError } = await supabase
      .from("vendors")
      .update(update)
      .in(
        "id",
        loose.filter((p) => p.account_id === accountId).map((p) => p.id),
      );
    if (linkError)
      go(page, { error: `${name}: ${friendly(linkError.message)}` });
    made++;
  }
  revalidatePath(BASE, "layout");
  go(`${BASE}/offices`, { grouped: String(made) });
}

// ---------- On a deal ----------

/**
 * Adds the ticked people to a deal, each in their own role (their title,
 * else their vendor type). Records the office when one was picked. Skips
 * anyone already on the deal in that role.
 */
export async function addVendorsToDeal(form: FormData) {
  const transactionId = String(form.get("transaction_id") ?? "");
  const officeId = String(form.get("company_id") ?? "") || null;
  const ids = form.getAll("vendor_ids").map(String).filter(Boolean);
  const supabase = await requireSupabase();
  const [{ data: deal }, mine] = await Promise.all([
    supabase
      .from("transactions")
      .select("account_id")
      .eq("id", transactionId)
      .maybeSingle<{ account_id: string }>(),
    myAccountIds(supabase),
  ]);
  if (!deal || !mine.includes(deal.account_id)) go("/trakkt");
  if (ids.length) {
    const [{ data: people }, { data: existing }] = await Promise.all([
      supabase
        .from("vendors")
        .select("id, account_id, title, category, archived, company_id")
        .in("id", ids)
        .returns<
          {
            id: string;
            account_id: string;
            title: string | null;
            category: string;
            archived: boolean;
            company_id: string | null;
          }[]
        >(),
      supabase
        .from("transaction_vendors")
        .select("vendor_id, role")
        .eq("transaction_id", transactionId)
        .returns<{ vendor_id: string; role: string }[]>(),
    ]);
    const have = new Set(
      (existing ?? []).map((e) => `${e.vendor_id}|${e.role}`),
    );
    const rows = (people ?? [])
      .filter((p) => !p.archived && mine.includes(p.account_id))
      .map((p) => ({
        account_id: deal.account_id,
        account_path: "",
        transaction_id: transactionId,
        vendor_id: p.id,
        role: tidyCategory(p.title || p.category || "Vendor"),
        company_id: p.company_id ?? officeId,
      }))
      .filter((r) => !have.has(`${r.vendor_id}|${r.role}`));
    if (rows.length) {
      const { error } = await supabase.from("transaction_vendors").insert(rows);
      if (error)
        go(`/trakkt/${transactionId}`, { error: friendly(error.message) });
    }
  }
  revalidatePath(`/trakkt/${transactionId}`);
  go(`/trakkt/${transactionId}`);
}
