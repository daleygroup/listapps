import Link from "next/link";
import {
  addCommissionLine,
  deleteCommissionLine,
  deleteDocument,
  markCommissionPaid,
  setDocumentReview,
  applyTaskList,
  linkContactToDeal,
  updateDealDetails,
  addVendorToDeal,
  removeVendorFromDeal,
} from "@/lib/services/crm-actions";
import { Btn, In } from "@/components/apps/ui";
import {
  DealFormEditor,
  type EditableField,
} from "@/components/apps/deal-form-editor";
import { STANDARD_LABEL } from "@/lib/trakkt-fields";
import { DocUpload } from "@/components/apps/doc-upload";
import { DealVendors } from "@/components/apps/deal-vendors";
import { DealWatchers } from "@/components/apps/deal-watchers";
import { DealTags } from "@/components/apps/deal-tags";
import { notFound } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds, myTeamMembers } from "@/lib/services/my-accounts";
import { TaskForm } from "@/components/apps/task-form";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  address,
  fullName,
  money,
  phone,
  shortDate,
} from "@/lib/format";
import {
  addNote,
  setTaskStatus,
  updateDeal,
} from "@/lib/services/trakkt-actions";

// Built-in form fields map to columns on the deal itself.
const STANDARD: Record<string, (d: Deal) => string> = {
  address_line_1: (d) => d.address_line1 ?? "",
  address_line_2: (d) => d.address_line2 ?? "",
  city: (d) => d.city ?? "",
  state: (d) => d.state ?? "",
  postal_code: (d) => d.postal_code ?? "",
  county: (d) => d.county ?? "",
  transaction_type: (d) => d.side,
  status: (d) => STATUS_LABELS[d.status] ?? d.status,
  transaction_stage: (d) => d.stage?.name ?? "",
  listing_amount: (d) => money(d.list_price),
  transaction_amount: (d) => money(d.sale_price),
  gci: (d) => money(d.gci),
  lead_source: (d) => d.lead_source?.name ?? "",
  lead_date: (d) => shortDate(d.lead_date),
  f_1st_time_appt_met: (d) => shortDate(d.appointment_date),
  signed_date: (d) => shortDate(d.signed_date),
  mls_live_date: (d) => shortDate(d.live_date),
  under_contract_date: (d) => shortDate(d.under_contract_date),
  forecasted_closed_date: (d) => shortDate(d.forecast_close_date),
  closed_settlement_date: (d) => shortDate(d.closed_date),
  lost_date: (d) => shortDate(d.lost_date),
  lost_reason: (d) => d.lost_reason?.name ?? "",
  created_date: (d) => shortDate(d.created_at),
};

type Contact = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  contact_phones: { phone_e164: string }[];
};

type Deal = {
  id: string;
  side: string;
  status: string;
  stage_id: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  county: string | null;
  list_price: number | null;
  sale_price: number | null;
  gci: number | null;
  lead_date: string | null;
  appointment_date: string | null;
  signed_date: string | null;
  live_date: string | null;
  under_contract_date: string | null;
  forecast_close_date: string | null;
  closed_date: string | null;
  lost_date: string | null;
  locked_at: string | null;
  created_at: string;
  custom: Record<string, string>;
  stage: { name: string } | null;
  lead_source: { name: string } | null;
  lost_reason: { name: string } | null;
  transaction_contacts: {
    role: string;
    is_primary: boolean;
    contact: Contact | null;
  }[];
  transaction_tag_links: { tag: { name: string } | null }[];
};

export default async function DealPage({
  params,
  searchParams,
}: PageProps<"/trakkt/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);

  const { data: deal } = await supabase
    .from("transactions")
    .select(
      `*, stage:pipeline_stages(name), lead_source:lead_sources(name), lost_reason:lost_reasons(name),
       transaction_contacts(role, is_primary, contact:contacts(id, first_name, last_name, email, contact_phones(phone_e164))),
       transaction_tag_links(tag:transaction_tags(name))`,
    )
    .eq("id", id)
    .maybeSingle<Deal>();
  if (!deal) notFound();

  const [
    { data: stages },
    { data: forms },
    { data: tasks },
    { data: notes },
    { data: allContacts },
    { data: taskLists },
    { data: docs },
    { data: docTypes },
    { data: commission },
    { data: dealVendors },
    { data: vendorList },
  ] = await Promise.all([
    supabase
      .from("pipeline_stages")
      .select("id, name")
      .in("account_id", accountIds)
      .order("sort_order"),
    supabase
      .from("forms")
      .select(
        "id, name, form_fields(sort_order, required, standard_field, custom_field:custom_fields(field_key, label, field_type, tooltip, options))",
      )
      .in("account_id", accountIds)
      .eq("archived", false)
      .order("sort_order"),
    supabase
      .from("tasks")
      .select(
        "id, name, description, status, due_on, contact:contacts(id, first_name, last_name), assignee:users!tasks_assignee_user_id_fkey(full_name, email)",
      )
      .eq("transaction_id", id)
      .order("due_on", { nullsFirst: false })
      .returns<
        {
          id: string;
          name: string;
          description: string | null;
          status: string;
          due_on: string | null;
          contact: {
            id: string;
            first_name: string | null;
            last_name: string | null;
          } | null;
          assignee: { full_name: string | null; email: string } | null;
        }[]
      >(),
    supabase
      .from("activities")
      .select("id, kind, body, occurred_at")
      .eq("transaction_id", id)
      .order("occurred_at", { ascending: false }),
    supabase
      .from("contacts")
      .select("id, first_name, last_name")
      .in("account_id", accountIds)
      .eq("status", "active")
      .order("last_name", { nullsFirst: false })
      .limit(2000),
    supabase
      .from("task_lists")
      .select("id, name")
      .in("account_id", accountIds)
      .eq("archived", false)
      .order("sort_order"),
    supabase
      .from("transaction_documents")
      .select(
        "id, file_name, review_status, created_at, document_type:document_types(name)",
      )
      .eq("transaction_id", id)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          file_name: string;
          review_status: string;
          created_at: string;
          document_type: { name: string } | null;
        }[]
      >(),
    supabase
      .from("document_types")
      .select("id, name")
      .in("account_id", accountIds)
      .order("name"),
    supabase
      .from("commission_lines")
      .select("id, payee_kind, payee_name, percent, amount, paid_on")
      .eq("transaction_id", id)
      .order("created_at"),
    supabase
      .from("transaction_vendors")
      .select(
        "id, role, vendor:vendors(company_name, contact_name, email, phone)",
      )
      .eq("transaction_id", id)
      .order("created_at")
      .returns<
        {
          id: string;
          role: string | null;
          vendor: {
            company_name: string | null;
            contact_name: string | null;
            email: string | null;
            phone: string | null;
          } | null;
        }[]
      >(),
    supabase
      .from("vendors")
      .select("id, company_name, contact_name")
      .in("account_id", accountIds)
      .eq("archived", false)
      .order("company_name"),
  ]);
  const commissionTotal = (commission ?? []).reduce(
    (s, l) => s + Number(l.amount ?? 0),
    0,
  );

  const formList = (forms ?? []) as unknown as {
    id: string;
    name: string;
    form_fields: (EditableField & { sort_order: number })[];
  }[];
  const activeForm = formList.find((f) => f.id === sp.form) ?? formList[0];
  const HIDDEN_STD = [
    "id",
    "first_name",
    "last_name",
    "contact_email",
    "mobile_phone_number",
    "team",
  ];
  const sortedFields = [...(activeForm?.form_fields ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .filter((f) => !HIDDEN_STD.includes(f.standard_field ?? ""));
  const editing = sp.edit === "1" && !!activeForm;
  const fieldRows = sortedFields.map((f) => {
    if (f.custom_field) {
      const raw = deal.custom?.[f.custom_field.field_key] ?? "";
      const t = f.custom_field.field_type;
      const value =
        t === "date" || t === "datetime"
          ? shortDate(raw)
          : t === "currency"
            ? money(raw)
            : raw;
      return { label: f.custom_field.label, value };
    }
    const key = f.standard_field ?? "";
    return {
      label: STANDARD_LABEL[key] ?? key.replace(/^f_/, "").replace(/_/g, " "),
      value: STANDARD[key]?.(deal) ?? "",
      standard: true,
    };
  });

  const clients = deal.transaction_contacts.filter((c) => c.contact);
  const members = await myTeamMembers(supabase, accountIds);
  const meId = (await supabase.auth.getUser()).data.user?.id;
  const tags = deal.transaction_tag_links
    .map((l) => l.tag?.name)
    .filter(Boolean) as string[];
  const primary =
    clients.find((c) => c.is_primary)?.contact ?? clients[0]?.contact;
  const openTasks = (tasks ?? []).filter(
    (t) => t.status === "to_do" || t.status === "waiting",
  );
  const doneTasks = (tasks ?? []).filter(
    (t) => t.status === "done" || t.status === "not_needed",
  );

  const keyDates = [
    ["Signed", deal.signed_date],
    ["Live", deal.live_date],
    ["Under contract", deal.under_contract_date],
    ["Forecast close", deal.forecast_close_date],
    ["Closed", deal.closed_date],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/trakkt" className="text-sm text-ink-muted hover:text-ink">
          ← Deals
        </Link>
        {typeof sp.error === "string" ? (
          <p
            role="alert"
            className="mt-3 rounded-card border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-ink"
          >
            {sp.error}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">
              {fullName(primary) || "Unnamed client"}
            </h1>
            <p className="text-ink-muted">
              {address(deal)} · <span className="capitalize">{deal.side}</span>
            </p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-semibold">
              {money(deal.sale_price ?? deal.list_price)}
            </div>
            {deal.gci ? (
              <div className="text-sm text-ink-muted">
                GCI {money(deal.gci)}
              </div>
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[deal.status]}`}
          >
            {STATUS_LABELS[deal.status]}
          </span>
          {deal.stage ? (
            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs">
              {deal.stage.name}
            </span>
          ) : null}
          {tags.map((t) => (
            <span
              key={t}
              className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs text-primary"
            >
              {t}
            </span>
          ))}
          {deal.locked_at ? (
            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-ink-muted">
              Locked
            </span>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <section className="rounded-card border border-border bg-surface">
            <div className="-mb-px flex gap-1 overflow-x-auto border-b border-border px-2 pt-2">
              {formList.map((f) => (
                <Link
                  key={f.id}
                  href={`/trakkt/${deal.id}?form=${f.id}`}
                  scroll={false}
                  className={`whitespace-nowrap rounded-t-lg border-b-2 px-3 py-2 text-sm ${
                    f.id === activeForm?.id
                      ? "border-link font-medium text-ink"
                      : "border-transparent text-ink-muted hover:text-ink"
                  }`}
                >
                  {f.name}
                </Link>
              ))}
            </div>
            <div className="flex items-center justify-end gap-4 px-4 pt-3 text-sm">
              {!editing && activeForm ? (
                <Link
                  href={`/trakkt/${deal.id}?form=${activeForm.id}&edit=1`}
                  scroll={false}
                  className="text-link hover:text-link-hover"
                >
                  Edit {activeForm.name}
                </Link>
              ) : null}
              <Link
                href={
                  activeForm
                    ? `/trakkt/settings/forms/${activeForm.id}`
                    : "/trakkt/settings"
                }
                className="text-ink-muted hover:text-ink"
              >
                Change this form
              </Link>
            </div>
            {editing && activeForm ? (
              <DealFormEditor
                dealId={deal.id}
                formId={activeForm.id}
                fields={sortedFields}
                custom={deal.custom ?? {}}
                standardValue={(k) => STANDARD[k]?.(deal) ?? ""}
              />
            ) : (
              <dl className="grid gap-x-6 sm:grid-cols-2">
                {fieldRows.map((r, i) => (
                  <div
                    key={i}
                    className="border-b border-border/60 px-4 py-2.5"
                  >
                    <dt
                      className={`text-xs text-ink-muted ${"standard" in r ? "capitalize" : ""}`}
                    >
                      {r.label}
                    </dt>
                    <dd className="min-h-5 whitespace-pre-wrap break-words text-sm">
                      {r.value || <span className="text-ink-muted/50">-</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">Tasks</h2>
            <form action={applyTaskList} className="mb-3 flex flex-wrap gap-2">
              <input type="hidden" name="transaction_id" value={deal.id} />
              <select
                name="task_list_id"
                required
                defaultValue=""
                className="min-w-0 flex-1 rounded-control border border-border bg-surface px-2 py-2 text-sm"
              >
                <option value="" disabled>
                  Apply a checklist...
                </option>
                {(taskLists ?? []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <Btn kind="ghost">Apply</Btn>
            </form>
            <TaskForm
              transactionId={deal.id}
              contacts={clients.map((c) => ({
                value: c.contact!.id,
                label: fullName(c.contact!) || "Unnamed",
              }))}
              members={members}
              meId={meId}
            />
            {openTasks.length === 0 ? (
              <p className="text-sm text-ink-muted">No open tasks.</p>
            ) : null}
            <ul className="space-y-2">
              {openTasks.map((t) => (
                <li key={t.id} className="flex items-start gap-3">
                  <form action={setTaskStatus}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="status" value="done" />
                    <button
                      title="Mark done"
                      className="mt-0.5 h-5 w-5 rounded border border-primary hover:bg-surface-muted"
                    />
                  </form>
                  <div className="text-sm">
                    <div>{t.name}</div>
                    <div className="text-xs text-ink-muted">
                      {[
                        t.due_on ? `Due ${shortDate(t.due_on)}` : null,
                        t.contact ? fullName(t.contact) : null,
                        t.assignee
                          ? `Assigned to ${t.assignee.full_name || t.assignee.email}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {doneTasks.length ? (
              <p className="mt-3 text-xs text-ink-muted">
                {doneTasks.length} completed
              </p>
            ) : null}
          </section>

          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">Documents</h2>
            <DocUpload transactionId={deal.id} types={docTypes ?? []} />
            {(docs ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">No documents yet.</p>
            ) : null}
            <ul className="mt-3 divide-y divide-border">
              {(docs ?? []).map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center gap-2 py-2 text-sm"
                >
                  <a
                    href={`/trakkt/documents/${d.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-w-0 flex-1 truncate font-medium text-primary hover:underline"
                  >
                    {d.file_name}
                  </a>
                  <span className="text-xs text-ink-muted">
                    {d.document_type?.name ?? ""}
                  </span>
                  <form action={setDocumentReview} className="flex gap-1">
                    <input type="hidden" name="id" value={d.id} />
                    <select
                      name="review_status"
                      defaultValue={d.review_status}
                      className="rounded-control border border-border bg-surface px-1 py-1 text-xs"
                    >
                      <option value="pending">Needs review</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <button className="text-xs text-primary">Save</button>
                  </form>
                  <form action={deleteDocument}>
                    <input type="hidden" name="id" value={d.id} />
                    <button className="text-xs text-danger">Delete</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-1 font-semibold">Commission</h2>
            <p className="mb-3 text-sm text-ink-muted">
              GCI {money(deal.gci)} · split out {money(commissionTotal)}
              {deal.gci != null
                ? ` · left ${money(Number(deal.gci) - commissionTotal)}`
                : ""}
            </p>
            <ul className="mb-3 divide-y divide-border">
              {(commission ?? []).map((l) => (
                <li
                  key={l.id}
                  className="flex flex-wrap items-center gap-2 py-2 text-sm"
                >
                  <span className="capitalize text-ink-muted">
                    {l.payee_kind}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {l.payee_name ?? ""}
                  </span>
                  <span>
                    {l.percent != null ? `${l.percent}% · ` : ""}
                    {money(l.amount)}
                  </span>
                  <form action={markCommissionPaid}>
                    <input type="hidden" name="id" value={l.id} />
                    <input
                      type="hidden"
                      name="paid"
                      value={l.paid_on ? "0" : "1"}
                    />
                    <button
                      className={`text-xs ${l.paid_on ? "text-success" : "text-primary"}`}
                    >
                      {l.paid_on ? `Paid ${shortDate(l.paid_on)}` : "Mark paid"}
                    </button>
                  </form>
                  <form action={deleteCommissionLine}>
                    <input type="hidden" name="id" value={l.id} />
                    <button className="text-xs text-danger">Remove</button>
                  </form>
                </li>
              ))}
            </ul>
            <form
              action={addCommissionLine}
              className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_6rem_7rem_auto]"
            >
              <input type="hidden" name="transaction_id" value={deal.id} />
              <select
                name="payee_kind"
                defaultValue="agent"
                className="rounded-control border border-border bg-surface px-2 py-2 text-sm"
              >
                <option value="agent">Agent</option>
                <option value="team">Team</option>
                <option value="brokerage">Brokerage</option>
                <option value="royalty">Royalty</option>
                <option value="referral">Referral</option>
                <option value="tc">TC</option>
                <option value="other">Other</option>
              </select>
              <input
                name="payee_name"
                placeholder="Paid to"
                className="rounded-control border border-border bg-surface px-3 py-2 text-sm"
              />
              <input
                name="percent"
                placeholder="% of GCI"
                className="rounded-control border border-border bg-surface px-3 py-2 text-sm"
              />
              <input
                name="amount"
                placeholder="or $ amount"
                className="rounded-control border border-border bg-surface px-3 py-2 text-sm"
              />
              <Btn kind="ghost">Add</Btn>
            </form>
          </section>

          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">Notes</h2>
            <form action={addNote} className="mb-4 space-y-2">
              <input type="hidden" name="transaction_id" value={deal.id} />
              <textarea
                name="body"
                rows={3}
                placeholder="Add a note"
                className="w-full rounded-control border border-border bg-surface-muted p-3 text-sm outline-none focus:border-primary"
              />
              <button className="rounded-control bg-primary px-4 py-2 text-sm font-medium text-primary-ink hover:opacity-90">
                Save note
              </button>
            </form>
            <ul className="space-y-3">
              {(notes ?? []).map((n) => (
                <li
                  key={n.id}
                  className="rounded-control bg-surface-muted p-3 text-sm"
                >
                  <div className="mb-1 text-xs text-ink-muted">
                    {shortDate(n.occurred_at)}
                  </div>
                  <div className="whitespace-pre-wrap">{n.body}</div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">Status</h2>
            <form action={updateDeal} className="space-y-3">
              <input type="hidden" name="id" value={deal.id} />
              <select
                name="status"
                defaultValue={deal.status}
                className="w-full rounded-control border border-border bg-surface-muted p-2 text-sm"
              >
                {Object.entries(STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <select
                name="stage_id"
                defaultValue={deal.stage_id ?? ""}
                className="w-full rounded-control border border-border bg-surface-muted p-2 text-sm"
              >
                <option value="">No stage</option>
                {(stages ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {openTasks.length && stages?.length ? (
                <p className="text-xs text-ink-muted">
                  {stages[stages.length - 1].name} needs every task done or not
                  needed ({openTasks.length} open).
                </p>
              ) : null}
              <button className="w-full rounded-control border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-surface-muted">
                Update
              </button>
            </form>
          </section>

          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">Details</h2>
            <form action={updateDealDetails} className="space-y-3">
              <input type="hidden" name="id" value={deal.id} />
              <In
                label="Address"
                name="address_line1"
                defaultValue={deal.address_line1}
              />
              <div className="grid grid-cols-3 gap-2">
                <In label="City" name="city" defaultValue={deal.city} />
                <In label="State" name="state" defaultValue={deal.state} />
                <In
                  label="Zip"
                  name="postal_code"
                  defaultValue={deal.postal_code}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <In
                  label="List price"
                  name="list_price"
                  defaultValue={deal.list_price}
                />
                <In
                  label="Sale price"
                  name="sale_price"
                  defaultValue={deal.sale_price}
                />
                <In label="GCI" name="gci" defaultValue={deal.gci} />
                <In
                  label="Lead date"
                  name="lead_date"
                  type="date"
                  defaultValue={deal.lead_date}
                />
                <In
                  label="Appointment met"
                  name="appointment_date"
                  type="date"
                  defaultValue={deal.appointment_date}
                />
                <In
                  label="Signed"
                  name="signed_date"
                  type="date"
                  defaultValue={deal.signed_date}
                />
                <In
                  label="MLS live"
                  name="live_date"
                  type="date"
                  defaultValue={deal.live_date}
                />
                <In
                  label="Under contract"
                  name="under_contract_date"
                  type="date"
                  defaultValue={deal.under_contract_date}
                />
                <In
                  label="Expected close"
                  name="forecast_close_date"
                  type="date"
                  defaultValue={deal.forecast_close_date}
                />
                <In
                  label="Closed"
                  name="closed_date"
                  type="date"
                  defaultValue={deal.closed_date}
                />
                <In
                  label="Lost"
                  name="lost_date"
                  type="date"
                  defaultValue={deal.lost_date}
                />
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Entering a date moves the status forward to match (signed, live,
                pending, closed or lost). It never moves it back.
              </p>
              <Btn kind="ghost">Save details</Btn>
            </form>
          </section>

          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">Vendors</h2>
            {dealVendors?.length ? (
              <ul className="mb-3 divide-y divide-border text-sm">
                {dealVendors.map((v) => (
                  <li key={v.id} className="py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-ink">
                          {v.vendor?.company_name || v.vendor?.contact_name}
                        </div>
                        <div className="text-xs text-ink-muted">
                          {[
                            v.role,
                            v.vendor?.company_name
                              ? v.vendor?.contact_name
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                          {v.vendor?.phone ? (
                            <a
                              href={`tel:${v.vendor.phone}`}
                              className="text-link"
                            >
                              {v.vendor.phone}
                            </a>
                          ) : null}
                          {v.vendor?.email ? (
                            <a
                              href={`mailto:${v.vendor.email}`}
                              className="truncate text-link"
                            >
                              {v.vendor.email}
                            </a>
                          ) : null}
                        </div>
                      </div>
                      <form action={removeVendorFromDeal}>
                        <input type="hidden" name="id" value={v.id} />
                        <input
                          type="hidden"
                          name="transaction_id"
                          value={deal.id}
                        />
                        <button className="text-xs text-ink-muted hover:text-danger">
                          Remove
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-3 text-sm text-ink-muted">No vendors yet.</p>
            )}
            <form action={addVendorToDeal} className="space-y-2">
              <input type="hidden" name="transaction_id" value={deal.id} />
              <select
                name="vendor_id"
                required
                defaultValue=""
                className="w-full rounded-control border border-border-strong bg-surface px-2 py-1.5 text-sm"
              >
                <option value="" disabled>
                  Pick a vendor
                </option>
                {(vendorList ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {[v.company_name, v.contact_name]
                      .filter(Boolean)
                      .join(" - ")}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  name="role"
                  list="vendor-roles"
                  placeholder="Role, e.g. Lender"
                  className="min-w-0 flex-1 rounded-control border border-border-strong bg-surface px-2 py-1.5 text-sm"
                />
                <datalist id="vendor-roles">
                  {[
                    "Lender",
                    "Title",
                    "Closing attorney",
                    "Home inspector",
                    "Termite",
                    "Home warranty",
                    "Insurance",
                    "Appraiser",
                    "Photographer",
                    "Builder",
                  ].map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
                <Btn kind="ghost">Add</Btn>
              </div>
            </form>
          </section>

          <section className="rounded-card border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">People</h2>
            <form action={linkContactToDeal} className="mb-3 flex gap-2">
              <input type="hidden" name="transaction_id" value={deal.id} />
              <select
                name="contact_id"
                required
                defaultValue=""
                className="min-w-0 flex-1 rounded-control border border-border bg-surface px-2 py-2 text-sm"
              >
                <option value="" disabled>
                  Add a contact...
                </option>
                {(allContacts ?? []).map((x) => (
                  <option key={x.id} value={x.id}>
                    {fullName(x) || "Unnamed"}
                  </option>
                ))}
              </select>
              <select
                name="role"
                defaultValue="client"
                className="rounded-control border border-border bg-surface px-2 py-2 text-sm"
              >
                <option value="client">Client</option>
                <option value="co_client">Co-client</option>
                <option value="other">Other</option>
              </select>
              <Btn kind="ghost">Add</Btn>
            </form>
            <ul className="space-y-3">
              {clients.map(({ contact, role }) => (
                <li key={`${contact!.id}-${role}`} className="text-sm">
                  <Link
                    href={`/pulse/${contact!.id}`}
                    className="font-medium hover:text-primary"
                  >
                    {fullName(contact) || "Unnamed"}
                  </Link>
                  <span className="ml-2 text-xs capitalize text-ink-muted">
                    {role.replace("_", " ")}
                  </span>
                  {contact!.contact_phones.map((p) => (
                    <div key={p.phone_e164}>
                      <a
                        href={`tel:${p.phone_e164}`}
                        className="text-ink-muted hover:text-ink"
                      >
                        {phone(p.phone_e164)}
                      </a>
                    </div>
                  ))}
                  {contact!.email ? (
                    <div>
                      <a
                        href={`mailto:${contact!.email}`}
                        className="text-ink-muted hover:text-ink"
                      >
                        {contact!.email}
                      </a>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <DealVendors dealId={deal.id} />

          <DealTags dealId={deal.id} />

          <DealWatchers dealId={deal.id} />

          {keyDates.length ? (
            <section className="rounded-card border border-border bg-surface p-4">
              <h2 className="mb-3 font-semibold">Key dates</h2>
              <dl className="space-y-1.5 text-sm">
                {keyDates.map(([l, v]) => (
                  <div key={l} className="flex justify-between gap-3">
                    <dt className="text-ink-muted">{l}</dt>
                    <dd>{shortDate(v)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
