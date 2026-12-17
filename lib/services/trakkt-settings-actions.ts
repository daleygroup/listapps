"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import {
  DATE_COLUMNS,
  dealDates,
  followDealDates,
} from "@/lib/services/follow-deal-dates";
import { FIELD_TYPES } from "@/lib/trakkt-fields";

/**
 * Fields and forms builder (Sisu-style: every field and form is a customer
 * setting; only the transaction ID and property address are locked).
 * Row Level Security is the real gate: writes need trakkt.configure on the
 * account that owns the row. Nothing here is ever deleted except a field's
 * placement on a form; fields and forms are archived instead.
 */

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

const text = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};

/** Account new settings belong to: first team, else first non-individual. */
async function settingsAccount(supabase: Supabase) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Please sign in again.");
  const { data } = await supabase
    .from("account_memberships")
    .select("account_id, role, account:accounts(account_type)")
    .eq("user_id", auth.user.id)
    .eq("status", "active")
    .returns<
      {
        account_id: string;
        role: string;
        account: { account_type: string } | null;
      }[]
    >();
  const rows = data ?? [];
  const pick =
    rows.find((m) => m.account?.account_type === "team") ??
    rows.find((m) => m.account?.account_type !== "individual") ??
    rows[0];
  if (!pick) throw new Error("You are not on a team yet.");
  return pick.account_id;
}

function friendly(message: string) {
  if (/row-level security|permission denied/i.test(message))
    return "Only an owner or admin can change fields and forms.";
  if (/duplicate key|unique/i.test(message))
    return "That name is already used. Pick another.";
  return message;
}

function keyFrom(label: string) {
  const k = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
  return /^[a-z]/.test(k) ? k : `f_${k || "field"}`;
}

function optionsFrom(raw: string | null) {
  return (raw ?? "")
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------- Fields ----------

export async function createField(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const label = text(form, "label");
  const type = text(form, "field_type") ?? "text";
  if (!label) throw new Error("Enter a field name.");
  if (!FIELD_TYPES.some((t) => t.value === type))
    throw new Error("Pick a field type.");

  const { data: existing } = await supabase
    .from("custom_fields")
    .select("field_key")
    .eq("account_id", accountId);
  const used = new Set((existing ?? []).map((r) => r.field_key));
  const base = keyFrom(label);
  let key = base;
  for (let i = 2; used.has(key); i++) key = `${base}_${i}`;

  const { data, error } = await supabase
    .from("custom_fields")
    .insert({
      account_id: accountId,
      account_path: "", // set by the database
      field_key: key,
      label,
      field_type: type,
      options: optionsFrom(text(form, "options")),
      tooltip: text(form, "tooltip"),
      applies_to: "transaction",
    })
    .select("id")
    .single();
  if (error) throw new Error(friendly(error.message));

  const formId = text(form, "form_id");
  if (formId) await placeField(supabase, formId, { custom_field_id: data.id });
  revalidatePath("/trakkt/settings", "layout");
}

export async function updateField(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const label = text(form, "label");
  if (!label) throw new Error("Enter a field name.");
  const { error } = await supabase
    .from("custom_fields")
    .update({
      label,
      tooltip: text(form, "tooltip"),
      options: optionsFrom(text(form, "options")),
    })
    .eq("id", id);
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/trakkt/settings", "layout");
}

// ---------- Forms ----------

export async function createForm(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const name = text(form, "name");
  if (!name) throw new Error("Enter a form name.");
  const { data: last } = await supabase
    .from("forms")
    .select("sort_order")
    .eq("account_id", accountId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const { data, error } = await supabase
    .from("forms")
    .insert({
      account_id: accountId,
      account_path: "",
      name,
      description: text(form, "description"),
      sort_order: (last?.[0]?.sort_order ?? 0) + 1,
    })
    .select("id")
    .single();
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/trakkt/settings", "layout");
  redirect(`/trakkt/settings/forms/${data.id}`);
}

export async function updateForm(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const name = text(form, "name");
  if (!name) throw new Error("Enter a form name.");
  const { error } = await supabase
    .from("forms")
    .update({ name, description: text(form, "description") })
    .eq("id", id);
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/trakkt/settings", "layout");
}

export async function setFormArchived(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const archived = String(form.get("archived")) === "true";
  const { error } = await supabase
    .from("forms")
    .update({ archived })
    .eq("id", id);
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/trakkt/settings", "layout");
}

/** Move a form one place left or right in the deal page's tab order. */
export async function moveForm(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const dir = String(form.get("dir")) === "up" ? -1 : 1;
  const { data: me } = await supabase
    .from("forms")
    .select("account_id")
    .eq("id", id)
    .single();
  if (!me) return;
  const { data: all } = await supabase
    .from("forms")
    .select("id")
    .eq("account_id", me.account_id)
    .order("sort_order")
    .order("name");
  await reorder(supabase, "forms", all ?? [], id, dir);
  revalidatePath("/trakkt/settings", "layout");
}

// ---------- Fields on a form ----------

async function placeField(
  supabase: Supabase,
  formId: string,
  what: { custom_field_id?: string; standard_field?: string },
) {
  const { data: f } = await supabase
    .from("forms")
    .select("account_id")
    .eq("id", formId)
    .single();
  if (!f) throw new Error("Form not found.");
  const { data: last } = await supabase
    .from("form_fields")
    .select("sort_order")
    .eq("form_id", formId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const { error } = await supabase.from("form_fields").insert({
    account_id: f.account_id,
    account_path: "",
    form_id: formId,
    custom_field_id: what.custom_field_id ?? null,
    standard_field: what.standard_field ?? null,
    sort_order: (last?.[0]?.sort_order ?? 0) + 1,
  });
  if (error) throw new Error(friendly(error.message));
}

export async function addFieldToForm(form: FormData) {
  const supabase = await requireSupabase();
  const formId = String(form.get("form_id"));
  const pick = text(form, "field");
  if (!pick) throw new Error("Pick a field to add.");
  if (pick.startsWith("std:"))
    await placeField(supabase, formId, { standard_field: pick.slice(4) });
  else await placeField(supabase, formId, { custom_field_id: pick });
  revalidatePath("/trakkt/settings", "layout");
}

/** Takes a field off a form. The field and every deal's value are kept. */
export async function removeFieldFromForm(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const { error } = await supabase.from("form_fields").delete().eq("id", id);
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/trakkt/settings", "layout");
}

export async function setFieldRequired(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const required = String(form.get("required")) === "true";
  const { error } = await supabase
    .from("form_fields")
    .update({ required })
    .eq("id", id);
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/trakkt/settings", "layout");
}

export async function moveFormField(form: FormData) {
  const supabase = await requireSupabase();
  const id = String(form.get("id"));
  const dir = String(form.get("dir")) === "up" ? -1 : 1;
  const { data: me } = await supabase
    .from("form_fields")
    .select("form_id")
    .eq("id", id)
    .single();
  if (!me) return;
  const { data: all } = await supabase
    .from("form_fields")
    .select("id")
    .eq("form_id", me.form_id)
    .order("sort_order")
    .order("created_at");
  await reorder(supabase, "form_fields", all ?? [], id, dir);
  revalidatePath("/trakkt/settings", "layout");
}

async function reorder(
  supabase: Supabase,
  table: "forms" | "form_fields",
  rows: { id: string }[],
  id: string,
  dir: number,
) {
  const ids = rows.map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  for (let k = 0; k < ids.length; k++) {
    const { error } = await supabase
      .from(table)
      .update({ sort_order: k + 1 })
      .eq("id", ids[k]);
    if (error) throw new Error(friendly(error.message));
  }
}

// ---------- Filling in a form on a deal ----------

/**
 * Saves the custom fields shown on one form of a deal. Values are stored as
 * text in transactions.custom, in the same shapes the Sisu import used
 * (dates YYYY-MM-DD, date-times "YYYY-MM-DD HH:MM:SS", yes/no True/False).
 */
export async function saveDealForm(form: FormData) {
  const supabase = await requireSupabase();
  const dealId = String(form.get("deal_id"));
  const formId = String(form.get("form_id"));
  const keys = String(form.get("keys") ?? "")
    .split(",")
    .filter((k) => /^[a-z][a-z0-9_]*$/.test(k));
  const { data: deal, error: readErr } = await supabase
    .from("transactions")
    .select(DATE_COLUMNS)
    .eq("id", dealId)
    .single<Record<string, unknown>>();
  if (readErr || !deal) throw new Error("Deal not found.");
  const custom = { ...((deal.custom ?? {}) as Record<string, unknown>) };
  for (const k of keys) {
    const all = form.getAll(`cf:${k}`).map((v) => String(v).trim());
    let v = all.filter(Boolean).join("; ");
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))
      v = `${v.replace("T", " ")}:00`;
    if (v === "") delete custom[k];
    else custom[k] = v;
  }
  const { error } = await supabase
    .from("transactions")
    .update({ custom })
    .eq("id", dealId);
  if (error) throw new Error(friendly(error.message));
  // T3: open template tasks follow any date fields that changed.
  const moved = await followDealDates(
    supabase,
    dealId,
    dealDates(deal),
    dealDates({ ...deal, custom }),
  );
  if (moved) revalidatePath("/trakkt/tasks");
  revalidatePath(`/trakkt/${dealId}`);
  redirect(`/trakkt/${dealId}?form=${formId}`);
}
