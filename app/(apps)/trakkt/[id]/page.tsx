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
} from "@/lib/services/crm-actions";
import { closeoutContact } from "@/lib/services/closeout-actions";
import { closeoutTodo } from "@/lib/closeout";
import { applyCommissionTemplate } from "@/lib/services/commission-template-actions";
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
  dateTime,
} from "@/lib/format";
import { accountZone } from "@/lib/services/account-zone";
import { DueChip } from "@/components/apps/due-chip";
import { keyDates, type KeyDate } from "@/lib/key-dates";
import { dueAgo, dueState } from "@/lib/due";
import { docChecklist, type DocType } from "@/lib/doc-checklist";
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
  created_date: (d) => shortDate(d.created_at, null),
};

type Contact = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  contact_phones: { phone_e164: string }[];
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  tags: string[] | null;
};

type Deal = {
  id: string;
  account_id: string;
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
  lead_source_id: string | null;
  lost_reason_id: string | null;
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
       transaction_contacts(role, is_primary, contact:contacts(id, first_name, last_name, email, address_line1, address_line2, city, state, postal_code, tags, contact_phones(phone_e164))),
       transaction_tag_links(tag:transaction_tags(name))`,
    )
    .eq("id", id)
    .maybeSingle<Deal>();
  if (!deal) notFound();
  const zone = await accountZone(supabase, deal.account_id);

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
    { data: leadSources },
    { data: lostReasons },
    { data: dateFields },
    { data: commissionTemplates },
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
        "id, file_name, review_status, created_at, document_type_id, document_type:document_types(name)",
      )
      .eq("transaction_id", id)
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          file_name: string;
          review_status: string;
          created_at: string;
          document_type_id: string | null;
          document_type: { name: string } | null;
        }[]
      >(),
    supabase
      .from("document_types")
      .select("id, name, category, client_type, required")
      .in("account_id", accountIds)
      .order("name")
      .returns<DocType[]>(),
    supabase
      .from("commission_lines")
      .select("id, payee_kind, payee_name, percent, amount, paid_on")
      .eq("transaction_id", id)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("lead_sources")
      .select("id, name, archived")
      .in("account_id", accountIds)
      .order("name"),
    supabase
      .from("lost_reasons")
      .select("id, name")
      .in("account_id", accountIds)
      .order("sort_order")
      .order("name"),
    supabase
      .from("custom_fields")
      .select("field_key, label")
      .eq("account_id", deal.account_id)
      .eq("applies_to", "transaction")
      .in("field_type", ["date", "datetime"]),
    supabase
      .from("commission_templates")
      .select("id, name")
      .eq("account_id", deal.account_id)
      .order("name"),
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

  const dates = keyDates(deal, deal.custom ?? {}, dateFields ?? []);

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

      {/* On phones and tablets Key dates comes right after the deal header. */}
      <KeyDatesPanel
        id="key-dates-top"
        className="lg:hidden"
        dates={dates}
        zone={zone}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <section className="rounded-card border border-border bg-surface">
            <div className="-mb-px flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border px-2 pt-2">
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
                      {t.due_on ? (
                        <>
                          <DueChip
                            date={t.due_on}
                            zone={zone}
                            prefix="Due "
                          />{" "}
                        </>
                      ) : null}
                      {[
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
            <RequiredDocs
              groups={docChecklist(docTypes ?? [], deal.side, docs ?? [])}
            />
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
            {commissionTemplates?.length ? (
              <form
                action={applyCommissionTemplate}
                className="mb-3 flex flex-wrap items-end gap-2"
              >
                <input type="hidden" name="transaction_id" value={deal.id} />
                <label className="min-w-0 flex-1 text-sm">
                  <span className="mb-1 block text-xs font-medium text-ink-soft">
                    Add lines from a template
                  </span>
                  <select
                    name="template_id"
                    required
                    defaultValue=""
                    className="w-full rounded-control border border-border bg-surface px-2 py-2 text-sm"
                  >
                    <option value="" disabled>
                      Pick a template
                    </option>
                    {commissionTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Btn kind="ghost">Apply</Btn>
              </form>
            ) : null}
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
                    {dateTime(n.occurred_at, zone)}
                  </div>
                  <div className="whitespace-pre-wrap">{n.body}</div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-6">
          <KeyDatesPanel
            id="key-dates"
            className="hidden lg:block"
            dates={dates}
            zone={zone}
          />

          {deal.status === "closed" ? (
            <CloseoutPanel deal={deal} clients={clients} />
          ) : null}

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
              <div className="grid gap-3 sm:grid-cols-2">
                <Pick
                  label="Lead source"
                  name="lead_source_id"
                  value={deal.lead_source_id}
                  options={(leadSources ?? []).filter(
                    (o) => !o.archived || o.id === deal.lead_source_id,
                  )}
                />
                <Pick
                  label="Lost reason"
                  name="lost_reason_id"
                  value={deal.lost_reason_id}
                  options={lostReasons ?? []}
                />
              </div>
              <p className="mt-2 text-xs text-ink-soft">
                Entering a date moves the status forward to match (signed, live,
                pending, closed or lost). It never moves it back.
              </p>
              <Btn kind="ghost">Save details</Btn>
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

          <DealVendors
            dealId={deal.id}
            pick={typeof sp.vendors === "string" ? sp.vendors : undefined}
          />

          <DealTags dealId={deal.id} />

          <DealWatchers dealId={deal.id} />
        </aside>
      </div>
    </div>
  );
}

/** T11: the required documents for this deal's side, ticked once uploaded. */
function RequiredDocs({ groups }: { groups: ReturnType<typeof docChecklist> }) {
  const items = groups.flatMap((g) => g.items);
  if (!items.length) return null;
  const done = items.filter((i) => i.uploaded > 0).length;
  return (
    <details className="mb-3 rounded-control border border-border">
      <summary className="flex min-h-tap cursor-pointer items-center justify-between gap-2 px-3 text-sm font-semibold">
        <span>Required documents</span>
        <span
          className={done === items.length ? "text-success" : "text-ink-soft"}
        >
          {done} of {items.length} in
        </span>
      </summary>
      <div className="space-y-3 border-t border-border px-3 py-2">
        {groups.map((g) => (
          <div key={g.category}>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
              {g.category}
            </p>
            <ul className="mt-1">
              {g.items.map((i) => (
                <li
                  key={i.id}
                  className="flex items-center justify-between gap-2 py-1 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${i.uploaded ? "border-success bg-success text-surface" : "border-border-strong"}`}
                    >
                      {i.uploaded ? "✓" : ""}
                    </span>
                    <span className="min-w-0">{i.name}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-ink-soft">
                    {i.approved
                      ? "Approved"
                      : i.uploaded
                        ? "Uploaded"
                        : "Missing"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

/** A pick list from the account's own list (lead sources, lost reasons). */
function Pick({
  label,
  name,
  value,
  options,
}: {
  label: string;
  name: string;
  value: string | null;
  options: { id: string; name: string }[];
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium text-ink-soft">
        {label}
      </span>
      <select
        name={name}
        defaultValue={value ?? ""}
        className="w-full rounded-control border border-border-strong bg-surface px-3 py-1.5 text-sm outline-none focus:border-link"
      >
        <option value="">None</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** D-UX-20: every date on the deal, soonest first; past dates say how long ago. */
function KeyDatesPanel({
  id,
  className,
  dates,
  zone,
}: {
  id: string;
  className: string;
  dates: KeyDate[];
  zone: string | null;
}) {
  return (
    <section
      id={id}
      className={`rounded-card border border-border bg-surface p-4 ${className}`}
    >
      <h2 className="mb-3 font-semibold">Key dates</h2>
      {dates.length === 0 ? (
        <p className="text-sm text-ink-soft">
          No dates yet. Add them in Details or on a form.
        </p>
      ) : (
        <dl className="divide-y divide-border/60 text-sm">
          {dates.map((k) => (
            <div
              key={`${k.label}-${k.date}`}
              className="flex items-center justify-between gap-3 py-1.5"
            >
              <dt className="min-w-0 text-ink-body">{k.label}</dt>
              <dd className="shrink-0">
                {dueState(k.date, zone) === "late" ? (
                  <span className="text-right">
                    <span className="block font-semibold text-danger">
                      {dueAgo(k.date, zone)}
                    </span>
                    <span className="block text-xs text-ink-soft">
                      {shortDate(k.date)}
                    </span>
                  </span>
                ) : (
                  <DueChip date={k.date} zone={zone} />
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** P18: offer the closeout updates for each client on a closed deal. */
function CloseoutPanel({
  deal,
  clients,
}: {
  deal: Deal;
  clients: Deal["transaction_contacts"];
}) {
  const rows = clients
    .filter((c) => c.contact)
    .map((c) => ({ c: c.contact!, todo: closeoutTodo(deal, c.contact!) }));
  if (!rows.length) return null;
  const home = [deal.address_line1, deal.city].filter(Boolean).join(", ");
  return (
    <section
      id="closeout"
      className="rounded-card border border-border bg-surface p-4"
    >
      <h2 className="mb-1 font-semibold">Closing out</h2>
      <p className="mb-3 text-sm text-ink-soft">
        Update your clients now that this deal is closed.
      </p>
      <ul className="space-y-3">
        {rows.map(({ c, todo }) => {
          const name =
            [c.first_name, c.last_name].filter(Boolean).join(" ") || "Client";
          const done = !todo.tags.length && !todo.address;
          return (
            <li key={c.id} className="rounded-control bg-surface-muted p-3">
              <div className="mb-1 text-sm font-medium [overflow-wrap:anywhere]">
                {name}
              </div>
              {done ? (
                <p className="text-sm text-success">Up to date</p>
              ) : (
                <form action={closeoutContact} className="space-y-2 text-sm">
                  <input type="hidden" name="transaction_id" value={deal.id} />
                  <input type="hidden" name="contact_id" value={c.id} />
                  {todo.address ? (
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        name="address"
                        value="1"
                        defaultChecked
                        className="mt-1"
                      />
                      <span className="[overflow-wrap:anywhere]">
                        Set their address to {home}
                      </span>
                    </label>
                  ) : null}
                  {todo.tags.length ? (
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        name="tags"
                        value="1"
                        defaultChecked
                        className="mt-1"
                      />
                      <span>Add tags {todo.tags.join(", ")}</span>
                    </label>
                  ) : null}
                  <Btn kind="ghost">Update</Btn>
                </form>
              )}
              {deal.side === "seller" ? (
                <Link
                  href={`/pulse/${c.id}`}
                  className="mt-2 inline-block text-sm font-medium text-link hover:text-link-hover"
                >
                  Add their new address
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
