"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { friendly, settingsAccount } from "@/lib/services/settings-account";
import {
  PAYEE_KINDS,
  linesForDeal,
  parseLines,
  type TemplateLine,
} from "@/lib/commission-template";

/** T13: the account's own commission templates, and applying one to a deal. */
const PAGE = "/trakkt/settings/commissions";

function back(error?: string): never {
  revalidatePath(PAGE);
  redirect(error ? `${PAGE}?error=${encodeURIComponent(error)}` : PAGE);
}

function name(form: FormData) {
  const v = String(form.get("name") ?? "").trim();
  if (!v) throw new Error("Enter a name.");
  return v.slice(0, 120);
}

async function readTemplate(id: string) {
  const supabase = await requireSupabase();
  const { data } = await supabase
    .from("commission_templates")
    .select("id, lines")
    .eq("id", id)
    .single();
  if (!data) throw new Error("Template not found.");
  return { supabase, lines: parseLines(data.lines) };
}

export async function addCommissionTemplate(form: FormData) {
  const supabase = await requireSupabase();
  const accountId = await settingsAccount(supabase);
  const { error } = await supabase.from("commission_templates").insert({
    account_id: accountId,
    account_path: "", // set by the database
    name: name(form),
    lines: [],
  });
  if (error) back(friendly(error.message));
  back();
}

export async function renameCommissionTemplate(form: FormData) {
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("commission_templates")
    .update({ name: name(form) })
    .eq("id", String(form.get("id")));
  if (error) back(friendly(error.message));
  back();
}

export async function removeCommissionTemplate(form: FormData) {
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("commission_templates")
    .delete()
    .eq("id", String(form.get("id")));
  if (error) back(friendly(error.message));
  back();
}

export async function addTemplateLine(form: FormData) {
  const id = String(form.get("id"));
  const kind = String(form.get("payee_kind"));
  if (!(PAYEE_KINDS as readonly string[]).includes(kind))
    back("Pick who is paid.");
  const raw = String(form.get("value") ?? "").trim();
  const isPercent = String(form.get("how")) !== "amount";
  const value = Number(raw.replace(/[%,$\s]/g, ""));
  if (!raw || !Number.isFinite(value) || value < 0)
    back("Enter a number for the line.");
  const { supabase, lines } = await readTemplate(id);
  const line: TemplateLine = {
    payee_kind: kind,
    payee_name: String(form.get("payee_name") ?? "").trim() || null,
    percent: isPercent ? value : null,
    basis: String(form.get("how")) === "left" ? "left" : "gci",
    amount: isPercent ? null : value,
  };
  const { error } = await supabase
    .from("commission_templates")
    .update({ lines: [...lines, line] })
    .eq("id", id);
  if (error) back(friendly(error.message));
  back();
}

export async function removeTemplateLine(form: FormData) {
  const id = String(form.get("id"));
  const at = Number(form.get("at"));
  const { supabase, lines } = await readTemplate(id);
  const { error } = await supabase
    .from("commission_templates")
    .update({ lines: lines.filter((_, i) => i !== at) })
    .eq("id", id);
  if (error) back(friendly(error.message));
  back();
}

export async function moveTemplateLine(form: FormData) {
  const id = String(form.get("id"));
  const at = Number(form.get("at"));
  const to = at + (form.get("dir") === "up" ? -1 : 1);
  const { supabase, lines } = await readTemplate(id);
  if (to < 0 || to >= lines.length) back();
  const next = [...lines];
  [next[at], next[to]] = [next[to], next[at]];
  const { error } = await supabase
    .from("commission_templates")
    .update({ lines: next })
    .eq("id", id);
  if (error) back(friendly(error.message));
  back();
}

/** Adds a template's lines to a deal, worked out from the deal's GCI. */
export async function applyCommissionTemplate(form: FormData) {
  const dealId = String(form.get("transaction_id"));
  const templateId = String(form.get("template_id") ?? "");
  if (!templateId) return;
  const { supabase, lines } = await readTemplate(templateId);
  const { data: deal } = await supabase
    .from("transactions")
    .select("account_id, gci")
    .eq("id", dealId)
    .single();
  if (!deal) throw new Error("Deal not found");
  const gci = deal.gci == null ? null : Number(deal.gci);
  const rows = linesForDeal(lines, gci).map((l, i) => ({
    ...l,
    account_id: deal.account_id,
    account_path: "",
    transaction_id: dealId,
    sort_order: i,
  }));
  if (rows.length) {
    const { error } = await supabase.from("commission_lines").insert(rows);
    if (error) throw new Error(error.message);
  }
  revalidatePath(`/trakkt/${dealId}`);
}
