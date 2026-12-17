"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { statusFromDates } from "@/lib/deal-status";

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;

/**
 * The account new records belong to: the signed-in person's first active
 * team or brokerage membership, read under RLS. Never taken from the form.
 */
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
  const pick =
    (data ?? []).find((m) => m.account?.account_type === "team") ??
    (data ?? []).find((m) => m.account?.account_type !== "individual") ??
    (data ?? [])[0];
  if (!pick) throw new Error("You are not on a team yet.");
  return { accountId: pick.account_id, userId: auth.user.id };
}

const text = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const num = (f: FormData, k: string) => {
  const v = text(f, k);
  if (!v) return null;
  const n = Number(v.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

/** US-first phone cleanup to E.164; returns null if it is not a phone. */
function toE164(raw: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (raw.trim().startsWith("+") && digits.length >= 7 && digits.length <= 15)
    return `+${digits}`;
  return null;
}

// ---------- Contacts (Pulse) ----------

export async function createContact(form: FormData) {
  const supabase = await requireSupabase();
  const { accountId, userId } = await homeAccount(supabase);
  const first = text(form, "first_name");
  const last = text(form, "last_name");
  if (!first && !last) throw new Error("Enter a name.");
  const { data, error } = await supabase
    .from("contacts")
    .insert({
      account_id: accountId,
      account_path: "", // set by the database
      owner_user_id: userId,
      first_name: first,
      last_name: last,
      email: text(form, "email"),
      company: text(form, "company"),
      stage: text(form, "stage") ?? "lead",
      lead_source_id: text(form, "lead_source_id"),
      notes: text(form, "notes"),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const p = toE164(text(form, "phone"));
  if (p) {
    await supabase.from("contact_phones").insert({
      account_id: accountId,
      account_path: "",
      contact_id: data.id,
      phone_e164: p,
      label: "mobile",
      is_primary: true,
    });
  }
  revalidatePath("/pulse");
  redirect(`/pulse/${data.id}`);
}

export async function updateContact(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await requireSupabase();
  const { data: c, error } = await supabase
    .from("contacts")
    .update({
      first_name: text(form, "first_name"),
      last_name: text(form, "last_name"),
      email: text(form, "email"),
      company: text(form, "company"),
      stage: text(form, "stage") ?? "lead",
      lead_source_id: text(form, "lead_source_id"),
      address_line1: text(form, "address_line1"),
      city: text(form, "city"),
      state: text(form, "state"),
      postal_code: text(form, "postal_code"),
      birthday: text(form, "birthday"),
      tags: (text(form, "tags") ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    })
    .eq("id", id)
    .select("account_id")
    .single();
  if (error) throw new Error(error.message);
  const p = toE164(text(form, "phone"));
  if (p) {
    const { data: existing } = await supabase
      .from("contact_phones")
      .select("id")
      .eq("contact_id", id)
      .eq("phone_e164", p)
      .maybeSingle();
    if (!existing) {
      await supabase
        .from("contact_phones")
        .update({ is_primary: false })
        .eq("contact_id", id);
      await supabase.from("contact_phones").insert({
        account_id: c.account_id,
        account_path: "",
        contact_id: id,
        phone_e164: p,
        label: "mobile",
        is_primary: true,
      });
    }
  }
  revalidatePath(`/pulse/${id}`);
  revalidatePath("/pulse");
}

export async function setContactStatus(form: FormData) {
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  if (!["active", "archived"].includes(status)) return;
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("contacts")
    .update({ status })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/pulse");
  revalidatePath(`/pulse/${id}`);
}

// ---------- Deals (Trakkt) ----------

const SIDES = ["buyer", "seller", "dual", "referral", "rental"];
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

export async function createDeal(form: FormData) {
  const supabase = await requireSupabase();
  const { accountId, userId } = await homeAccount(supabase);
  const side = String(form.get("side"));
  const status = String(form.get("status") || "pipeline");
  if (!SIDES.includes(side) || !STATUSES.includes(status))
    throw new Error("Pick a side and status.");

  // Client: an existing contact, or a new one from the name typed.
  let contactId = text(form, "contact_id");
  if (!contactId) {
    const first = text(form, "client_first");
    const last = text(form, "client_last");
    if (first || last) {
      const { data: c, error } = await supabase
        .from("contacts")
        .insert({
          account_id: accountId,
          account_path: "",
          owner_user_id: userId,
          first_name: first,
          last_name: last,
          email: text(form, "client_email"),
          stage: "client",
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      contactId = c.id;
      const p = toE164(text(form, "client_phone"));
      if (p)
        await supabase.from("contact_phones").insert({
          account_id: accountId,
          account_path: "",
          contact_id: c.id,
          phone_e164: p,
          label: "mobile",
          is_primary: true,
        });
    }
  }

  const { data: deal, error } = await supabase
    .from("transactions")
    .insert({
      account_id: accountId,
      account_path: "",
      agent_user_id: userId,
      side,
      status,
      address_line1: text(form, "address_line1"),
      city: text(form, "city"),
      state: text(form, "state"),
      postal_code: text(form, "postal_code"),
      list_price: num(form, "list_price"),
      sale_price: num(form, "sale_price"),
      forecast_close_date: text(form, "forecast_close_date"),
      lead_source_id: text(form, "lead_source_id"),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  if (contactId) {
    const { error: linkError } = await supabase
      .from("transaction_contacts")
      .insert({
        account_id: accountId,
        account_path: "",
        transaction_id: deal.id,
        contact_id: contactId,
        role: "client",
        is_primary: true,
      });
    if (linkError) throw new Error(linkError.message);
  }
  revalidatePath("/trakkt");
  redirect(`/trakkt/${deal.id}`);
}

export async function updateDealDetails(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await requireSupabase();
  const { data: current } = await supabase
    .from("transactions")
    .select("status")
    .eq("id", id)
    .single();
  const dates = {
    lead_date: text(form, "lead_date"),
    appointment_date: text(form, "appointment_date"),
    signed_date: text(form, "signed_date"),
    live_date: text(form, "live_date"),
    under_contract_date: text(form, "under_contract_date"),
    forecast_close_date: text(form, "forecast_close_date"),
    closed_date: text(form, "closed_date"),
    lost_date: text(form, "lost_date"),
  };
  const { error } = await supabase
    .from("transactions")
    .update({
      address_line1: text(form, "address_line1"),
      city: text(form, "city"),
      state: text(form, "state"),
      postal_code: text(form, "postal_code"),
      list_price: num(form, "list_price"),
      sale_price: num(form, "sale_price"),
      gci: num(form, "gci"),
      ...dates,
      ...(current ? { status: statusFromDates(current.status, dates) } : {}),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${id}`);
  revalidatePath("/trakkt");
}

export async function linkContactToDeal(form: FormData) {
  const transactionId = String(form.get("transaction_id"));
  const contactId = text(form, "contact_id");
  const role = text(form, "role") ?? "client";
  if (!contactId) return;
  const supabase = await requireSupabase();
  const { data: deal } = await supabase
    .from("transactions")
    .select("account_id")
    .eq("id", transactionId)
    .single();
  if (!deal) throw new Error("Deal not found");
  const { error } = await supabase.from("transaction_contacts").insert({
    account_id: deal.account_id,
    account_path: "",
    transaction_id: transactionId,
    contact_id: contactId,
    role,
    is_primary: false,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${transactionId}`);
}

// ---------- Tasks ----------

export async function addTask(form: FormData) {
  const name = text(form, "name");
  if (!name) return;
  const transactionId = text(form, "transaction_id");
  const contactId = text(form, "contact_id");
  const supabase = await requireSupabase();
  const { accountId, userId } = await homeAccount(supabase);
  let account = accountId;
  if (contactId && !transactionId) {
    const { data } = await supabase
      .from("contacts")
      .select("account_id")
      .eq("id", contactId)
      .single();
    if (data) account = data.account_id;
  }
  if (transactionId) {
    const { data } = await supabase
      .from("transactions")
      .select("account_id")
      .eq("id", transactionId)
      .single();
    if (data) account = data.account_id;
  }
  const { error } = await supabase.from("tasks").insert({
    account_id: account,
    account_path: "",
    transaction_id: transactionId,
    contact_id: contactId,
    name,
    due_on: text(form, "due_on"),
    assignee_user_id: text(form, "assignee_user_id") ?? userId,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/trakkt/tasks");
  if (transactionId) revalidatePath(`/trakkt/${transactionId}`);
  if (contactId) revalidatePath(`/pulse/${contactId}`);
}

// ---------- Task lists (checklists imported from Sisu) ----------

const ANCHOR_COLUMNS: Record<string, string> = {
  under_contract_date: "under_contract_date",
  finalized_date: "under_contract_date",
  signed_date: "signed_date",
  forecasted_closed_date: "forecast_close_date",
  closed_settlement_date: "closed_date",
  mls_live_date: "live_date",
  f_1st_time_appt_met: "appointment_date",
};

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Adds every task in a checklist to a deal, with due dates from the deal's dates. */
export async function applyTaskList(form: FormData) {
  const transactionId = String(form.get("transaction_id"));
  const listId = text(form, "task_list_id");
  if (!listId) return;
  const supabase = await requireSupabase();
  const { data: deal } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", transactionId)
    .single();
  if (!deal) throw new Error("Deal not found");
  const { data: templates, error: tErr } = await supabase
    .from("task_templates")
    .select("id, name, description, due_offset_days, due_anchor, applies_to")
    .eq("task_list_id", listId)
    .eq("archived", false)
    .order("sort_order");
  if (tErr) throw new Error(tErr.message);
  const today = new Date().toISOString().slice(0, 10);
  const row = deal as Record<string, unknown>;
  const custom = (row.custom ?? {}) as Record<string, unknown>;
  const rows = (templates ?? [])
    .filter(
      (t) =>
        !t.applies_to ||
        t.applies_to === "all" ||
        t.applies_to === deal.side ||
        deal.side === "dual",
    )
    .map((t) => {
      let anchor: string | null = null;
      if (t.due_anchor === "created") anchor = today;
      else if (t.due_anchor) {
        const col = ANCHOR_COLUMNS[t.due_anchor];
        const v = col ? row[col] : custom[t.due_anchor];
        anchor =
          typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v : null;
      }
      return {
        account_id: deal.account_id,
        account_path: "",
        transaction_id: transactionId,
        task_template_id: t.id,
        name: t.name,
        description: t.description,
        due_on:
          anchor && t.due_offset_days != null
            ? addDays(anchor, t.due_offset_days)
            : null,
      };
    });
  if (rows.length) {
    const { error } = await supabase.from("tasks").insert(rows);
    if (error) throw new Error(error.message);
  }
  revalidatePath(`/trakkt/${transactionId}`);
  revalidatePath("/trakkt/tasks");
}

// ---------- Documents ----------

export async function recordDocument(form: FormData) {
  const transactionId = String(form.get("transaction_id"));
  const storagePath = String(form.get("storage_path"));
  // The file must sit in this deal's folder; never trust a path elsewhere.
  if (!storagePath.startsWith(`${transactionId}/`))
    throw new Error("Bad file path.");
  const supabase = await requireSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const { data: deal } = await supabase
    .from("transactions")
    .select("account_id")
    .eq("id", transactionId)
    .single();
  if (!deal) throw new Error("Deal not found");
  const { error } = await supabase.from("transaction_documents").insert({
    account_id: deal.account_id,
    account_path: "",
    transaction_id: transactionId,
    document_type_id: text(form, "document_type_id"),
    file_name: text(form, "file_name") ?? "Document",
    storage_path: storagePath,
    review_status: "pending",
    uploaded_by_user_id: auth.user?.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${transactionId}`);
}

export async function setDocumentReview(form: FormData) {
  const id = String(form.get("id"));
  const status = String(form.get("review_status"));
  if (!["pending", "approved", "rejected"].includes(status)) return;
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("transaction_documents")
    .update({ review_status: status })
    .eq("id", id)
    .select("transaction_id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${data.transaction_id}`);
}

export async function deleteDocument(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await requireSupabase();
  const { data: doc } = await supabase
    .from("transaction_documents")
    .select("transaction_id, storage_path")
    .eq("id", id)
    .single();
  if (!doc) return;
  // D-015: only the uploader or an owner/admin may delete; anyone else gets no rows back.
  const { data: removed, error } = await supabase
    .from("transaction_documents")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw new Error(error.message);
  if (!removed?.length)
    throw new Error(
      "Only the person who uploaded this document, or an owner or admin, can delete it.",
    );
  if (doc.storage_path)
    await supabase.storage
      .from("transaction-documents")
      .remove([doc.storage_path]);
  revalidatePath(`/trakkt/${doc.transaction_id}`);
}

// ---------- Commissions ----------

const PAYEE_KINDS = [
  "agent",
  "team",
  "brokerage",
  "royalty",
  "referral",
  "tc",
  "other",
];

export async function addCommissionLine(form: FormData) {
  const transactionId = String(form.get("transaction_id"));
  const kind = String(form.get("payee_kind"));
  if (!PAYEE_KINDS.includes(kind)) throw new Error("Pick who is paid.");
  const percent = num(form, "percent");
  let amount = num(form, "amount");
  const supabase = await requireSupabase();
  const { data: deal } = await supabase
    .from("transactions")
    .select("account_id, gci")
    .eq("id", transactionId)
    .single();
  if (!deal) throw new Error("Deal not found");
  if (amount == null && percent != null && deal.gci != null)
    amount = Math.round(Number(deal.gci) * percent) / 100;
  const { error } = await supabase.from("commission_lines").insert({
    account_id: deal.account_id,
    account_path: "",
    transaction_id: transactionId,
    payee_kind: kind,
    payee_name: text(form, "payee_name"),
    percent,
    amount,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${transactionId}`);
}

export async function deleteCommissionLine(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("commission_lines")
    .delete()
    .eq("id", id)
    .select("transaction_id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${data.transaction_id}`);
}

export async function markCommissionPaid(form: FormData) {
  const id = String(form.get("id"));
  const paid = form.get("paid") === "1";
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("commission_lines")
    .update({ paid_on: paid ? new Date().toISOString().slice(0, 10) : null })
    .eq("id", id)
    .select("transaction_id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${data.transaction_id}`);
}

// ---------- Contact sharing (D-018) ----------

/** Share a contact with a teammate. The database allows only the owner, or an owner/admin above. */
export async function shareContact(form: FormData) {
  const contactId = String(form.get("contact_id"));
  const userId = text(form, "user_id");
  if (!userId) return;
  const supabase = await requireSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const { data: contact } = await supabase
    .from("contacts")
    .select("account_id, owner_user_id")
    .eq("id", contactId)
    .single();
  if (!contact) throw new Error("Contact not found.");
  if (contact.owner_user_id === userId) return;
  const { error } = await supabase.from("contact_shares").insert({
    account_id: contact.account_id,
    account_path: "",
    contact_id: contactId,
    shared_with_user_id: userId,
    shared_by_user_id: auth.user?.id,
  });
  if (error && error.code !== "23505")
    throw new Error(
      "Only the contact's owner, or an owner or admin above them, can share it.",
    );
  revalidatePath(`/pulse/${contactId}`);
}

export async function unshareContact(form: FormData) {
  const id = String(form.get("id"));
  const contactId = String(form.get("contact_id"));
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from("contact_shares")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length)
    throw new Error(
      "Only the contact's owner, or an owner or admin above them, can stop sharing it.",
    );
  revalidatePath(`/pulse/${contactId}`);
}

// ---------- Contact relationships (P10) ----------

export async function addRelationship(form: FormData) {
  const contactId = String(form.get("contact_id"));
  const relatedId = text(form, "related_contact_id");
  const relationship = text(form, "relationship") ?? "Related";
  if (!relatedId || relatedId === contactId) return;
  const supabase = await requireSupabase();
  const { data: c } = await supabase
    .from("contacts")
    .select("account_id")
    .eq("id", contactId)
    .single();
  if (!c) throw new Error("Contact not found.");
  const { error } = await supabase.from("contact_relationships").insert({
    account_id: c.account_id,
    account_path: "",
    contact_id: contactId,
    related_contact_id: relatedId,
    relationship,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/pulse/${contactId}`);
  revalidatePath(`/pulse/${relatedId}`);
}

export async function removeRelationship(form: FormData) {
  const id = String(form.get("id"));
  const contactId = String(form.get("contact_id"));
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("contact_relationships")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/pulse/${contactId}`);
}

// ---------- Vendors on a deal ----------

export async function addVendorToDeal(form: FormData) {
  const transactionId = String(form.get("transaction_id"));
  const vendorId = text(form, "vendor_id");
  if (!vendorId) throw new Error("Pick a vendor.");
  const supabase = await requireSupabase();
  const { data: deal } = await supabase
    .from("transactions")
    .select("account_id")
    .eq("id", transactionId)
    .single();
  if (!deal) throw new Error("Deal not found");
  const { error } = await supabase.from("transaction_vendors").insert({
    account_id: deal.account_id,
    account_path: "",
    transaction_id: transactionId,
    vendor_id: vendorId,
    role: text(form, "role"),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${transactionId}`);
}

/** Takes a vendor off a deal. The vendor itself is kept. */
export async function removeVendorFromDeal(form: FormData) {
  const id = String(form.get("id"));
  const transactionId = String(form.get("transaction_id"));
  const supabase = await requireSupabase();
  const { error } = await supabase
    .from("transaction_vendors")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/trakkt/${transactionId}`);
}
