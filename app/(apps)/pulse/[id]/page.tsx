import Link from "next/link";
import { localInputValue } from "@/lib/logged-at";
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
  dateTime,
} from "@/lib/format";
import { accountZone } from "@/lib/services/account-zone";
import { addContactNote } from "@/lib/services/pulse-actions";
import {
  addRelationship,
  removeRelationship,
  setContactStatus,
  shareContact,
  unshareContact,
  updateContact,
} from "@/lib/services/crm-actions";
import { setTaskStatus } from "@/lib/services/trakkt-actions";
import { DueChip } from "@/components/apps/due-chip";
import { PersonFields } from "@/components/apps/person-fields";
import type { FieldDef } from "@/components/apps/field-control";
import { Btn, CONTACT_STAGES, In, Pick } from "@/components/apps/ui";

type Contact = {
  id: string;
  account_id: string;
  custom: Record<string, string> | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  company: string | null;
  status: string;
  lead_source_id: string | null;
  stage: string;
  tags: string[];
  address_line1: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  birthday: string | null;
  owner_user_id: string;
  owner: { full_name: string | null; email: string } | null;
  contact_shares: {
    id: string;
    user: { id: string; full_name: string | null; email: string } | null;
  }[];
  lead_source: { name: string } | null;
  contact_phones: { phone_e164: string; label: string }[];
  transaction_contacts: {
    role: string;
    transaction: {
      id: string;
      side: string;
      status: string;
      address_line1: string | null;
      city: string | null;
      sale_price: number | null;
      list_price: number | null;
    } | null;
  }[];
};

const LOG_FILTERS = [
  ["", "All"],
  ["note", "Notes"],
  ["call", "Calls"],
  ["text", "Texts"],
  ["email", "Emails"],
  ["meeting", "Meetings"],
  ["showing", "Showings"],
] as const;

export default async function ContactPage({
  params,
  searchParams,
}: PageProps<"/pulse/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const logFilter = LOG_FILTERS.some(([k]) => k === sp.log)
    ? String(sp.log)
    : "";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data: c } = await supabase
    .from("contacts")
    .select(
      "id, account_id, custom, first_name, last_name, email, company, status, lead_source_id, stage, tags, address_line1, city, state, postal_code, birthday, owner_user_id, owner:users!contacts_owner_user_id_fkey(full_name, email), contact_shares(id, user:users!contact_shares_shared_with_user_id_fkey(id, full_name, email)), lead_source:lead_sources(name), contact_phones(phone_e164, label), transaction_contacts(role, transaction:transactions(id, side, status, address_line1, city, sale_price, list_price))",
    )
    .eq("id", id)
    .maybeSingle<Contact>();
  if (!c) notFound();
  const [zone, { data: personFields }] = await Promise.all([
    accountZone(supabase, c.account_id),
    supabase
      .from("custom_fields")
      .select("field_key, label, field_type, tooltip, options")
      .eq("account_id", c.account_id)
      .eq("applies_to", "contact")
      .order("label")
      .returns<FieldDef[]>(),
  ]);
  const deals = c.transaction_contacts
    .map((x) => x.transaction)
    .filter((t): t is NonNullable<typeof t> => !!t);
  const dealIds = deals.map((d) => d.id);
  const members = await myTeamMembers(supabase, accountIds);
  const meId = (await supabase.auth.getUser()).data.user?.id;
  const sharedIds = new Set(c.contact_shares.map((s) => s.user?.id));
  const shareable = members.filter(
    (m) => m.id !== c.owner_user_id && !sharedIds.has(m.id),
  );

  type Rel = {
    id: string;
    relationship: string;
    contact_id: string;
    a: {
      id: string;
      first_name: string | null;
      last_name: string | null;
    } | null;
    b: {
      id: string;
      first_name: string | null;
      last_name: string | null;
    } | null;
  };
  const [{ data: rels }, { data: others }] = await Promise.all([
    supabase
      .from("contact_relationships")
      .select(
        "id, relationship, contact_id, a:contacts!contact_relationships_contact_id_fkey(id, first_name, last_name), b:contacts!contact_relationships_related_contact_id_fkey(id, first_name, last_name)",
      )
      .or(`contact_id.eq.${id},related_contact_id.eq.${id}`)
      .returns<Rel[]>(),
    supabase
      .from("contacts")
      .select("id, first_name, last_name")
      .neq("id", id)
      .eq("status", "active")
      .order("last_name", { nullsFirst: false })
      .limit(1000),
  ]);
  const related = (rels ?? []).map((r) => ({
    id: r.id,
    relationship: r.relationship,
    other: r.contact_id === id ? r.b : r.a,
  }));

  const [{ data: notes }, { data: tasks }, { data: sources }] =
    await Promise.all([
      supabase
        .from("activities")
        .select("id, kind, body, occurred_at, user:users(full_name, email)")
        .eq("contact_id", id)
        .order("occurred_at", { ascending: false })
        .returns<
          {
            id: string;
            kind: string;
            body: string | null;
            occurred_at: string;
            user: { full_name: string | null; email: string } | null;
          }[]
        >(),
      supabase
        .from("tasks")
        .select(
          "id, name, due_on, transaction:transactions(id, address_line1, city), assignee:users!tasks_assignee_user_id_fkey(full_name, email)",
        )
        .or(
          [
            `contact_id.eq.${id}`,
            ...dealIds.map((d) => `transaction_id.eq.${d}`),
          ].join(","),
        )
        .in("status", ["to_do", "waiting"])
        .order("due_on", { nullsFirst: false })
        .returns<
          {
            id: string;
            name: string;
            due_on: string | null;
            transaction: {
              id: string;
              address_line1: string | null;
              city: string | null;
            } | null;
            assignee: { full_name: string | null; email: string } | null;
          }[]
        >(),
      supabase
        .from("lead_sources")
        .select("id, name")
        .in("account_id", accountIds)
        .eq("archived", false)
        .order("name"),
    ]);
  const primaryPhone = c.contact_phones[0]?.phone_e164 ?? "";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pulse" className="text-sm text-ink-muted hover:text-ink">
          ← Contacts
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">
          {fullName(c) || "Unnamed"}
        </h1>
        <p className="text-ink-muted">
          <span className="capitalize">{c.stage}</span>
          {c.lead_source ? ` · ${c.lead_source.name}` : ""}
          {` · Owner: ${c.owner_user_id === meId ? "You" : c.owner?.full_name || c.owner?.email || "Unknown"}`}
        </p>
        {c.tags.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {c.tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs"
              >
                {t}
              </span>
            ))}
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {c.contact_phones.map((p) => (
            <a
              key={p.phone_e164}
              href={`tel:${p.phone_e164}`}
              className="rounded-control border border-border bg-surface px-3 py-2 text-sm hover:bg-surface-muted"
            >
              Call {phone(p.phone_e164)}
            </a>
          ))}
          {c.contact_phones.slice(0, 1).map((p) => (
            <a
              key={`sms-${p.phone_e164}`}
              href={`sms:${p.phone_e164}`}
              className="rounded-control border border-border bg-surface px-3 py-2 text-sm hover:bg-surface-muted"
            >
              Text
            </a>
          ))}
          {c.email ? (
            <a
              href={`mailto:${c.email}`}
              className="rounded-control border border-border bg-surface px-3 py-2 text-sm hover:bg-surface-muted"
            >
              Email {c.email}
            </a>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/trakkt/new?contact=${c.id}`}
          className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:opacity-90"
        >
          + New deal for this contact
        </Link>
        <form action={setContactStatus}>
          <input type="hidden" name="id" value={c.id} />
          <input
            type="hidden"
            name="status"
            value={c.status === "archived" ? "active" : "archived"}
          />
          <Btn kind="ghost">
            {c.status === "archived" ? "Restore contact" : "Archive contact"}
          </Btn>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-border bg-surface p-4">
          <h2 className="mb-3 font-semibold">Details</h2>
          <form action={updateContact} className="space-y-4">
            <input type="hidden" name="id" value={c.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <In
                label="First name"
                name="first_name"
                defaultValue={c.first_name}
              />
              <In
                label="Last name"
                name="last_name"
                defaultValue={c.last_name}
              />
              <In
                label="Mobile phone"
                name="phone"
                type="tel"
                defaultValue={primaryPhone ? phone(primaryPhone) : ""}
              />
              <In
                label="Email"
                name="email"
                type="email"
                defaultValue={c.email}
              />
              <In label="Company" name="company" defaultValue={c.company} />
              <Pick
                label="Stage"
                name="stage"
                defaultValue={c.stage}
                options={
                  CONTACT_STAGES.some((o) => o.value === c.stage)
                    ? CONTACT_STAGES
                    : [...CONTACT_STAGES, { value: c.stage, label: c.stage }]
                }
              />
              <Pick
                label="Lead source"
                name="lead_source_id"
                defaultValue={c.lead_source_id}
                empty="None"
                options={(sources ?? []).map((s) => ({
                  value: s.id,
                  label: s.name,
                }))}
              />
              <In
                label="Street address"
                name="address_line1"
                defaultValue={c.address_line1}
              />
              <In label="City" name="city" defaultValue={c.city} />
              <In label="State" name="state" defaultValue={c.state} />
              <In label="ZIP" name="postal_code" defaultValue={c.postal_code} />
              <In
                label="Birthday"
                name="birthday"
                type="date"
                defaultValue={c.birthday}
              />
              <In
                label="Tags (comma separated)"
                name="tags"
                defaultValue={c.tags.join(", ")}
                placeholder="e.g. Closed 2025, Buyer 2025"
              />
            </div>
            <Btn>Save changes</Btn>
          </form>
        </section>

        <section className="rounded-card border border-border bg-surface p-4">
          <h2 className="mb-3 font-semibold">Tasks</h2>
          <TaskForm
            contactId={c.id}
            deals={deals.map((d) => ({ value: d.id, label: address(d) }))}
            members={members}
            meId={meId}
            placeholder="New task, e.g. Call back Friday"
          />
          {(tasks ?? []).length === 0 ? (
            <p className="text-sm text-ink-muted">No open tasks.</p>
          ) : null}
          <ul className="space-y-2">
            {(tasks ?? []).map((t) => (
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
                      t.transaction ? address(t.transaction) : null,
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
        </section>

        <section className="rounded-card border border-border bg-surface p-4">
          <h2 className="mb-3 font-semibold">Deals</h2>
          {c.transaction_contacts.length === 0 ? (
            <p className="text-sm text-ink-muted">No deals yet.</p>
          ) : null}
          <ul className="space-y-2">
            {c.transaction_contacts
              .filter((x) => x.transaction)
              .map(({ transaction: t, role }) => (
                <li key={t!.id}>
                  <Link
                    href={`/trakkt/${t!.id}`}
                    className="flex items-center justify-between gap-3 rounded-control bg-surface-muted p-3 text-sm hover:bg-surface-muted"
                  >
                    <div>
                      <div className="font-medium">{address(t!)}</div>
                      <div className="text-xs capitalize text-ink-muted">
                        {t!.side} · {role.replace("_", " ")} ·{" "}
                        {money(t!.sale_price ?? t!.list_price)}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[t!.status]}`}
                    >
                      {STATUS_LABELS[t!.status]}
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>

        <PersonFields
          contactId={c.id}
          fields={personFields ?? []}
          custom={c.custom ?? {}}
          editing={sp.edit === "fields"}
        />

        <section className="rounded-card border border-border bg-surface p-4">
          <h2 className="mb-3 font-semibold">Relationships</h2>
          <form action={addRelationship} className="mb-3 flex flex-wrap gap-2">
            <input type="hidden" name="contact_id" value={c.id} />
            <select
              name="related_contact_id"
              defaultValue=""
              className="min-w-0 flex-1 rounded-control border border-border bg-surface-muted px-3 py-2 text-sm"
            >
              <option value="" disabled>
                Pick a contact
              </option>
              {(others ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {fullName(o) || "Unnamed"}
                </option>
              ))}
            </select>
            <input
              name="relationship"
              placeholder="Spouse, co-buyer, referred by"
              className="w-44 rounded-control border border-border bg-surface-muted px-3 py-2 text-sm"
            />
            <Btn>Add</Btn>
          </form>
          {related.length === 0 ? (
            <p className="text-sm text-ink-muted">No relationships yet.</p>
          ) : null}
          <ul className="space-y-2">
            {related.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                {r.other ? (
                  <Link
                    href={`/pulse/${r.other.id}`}
                    className="hover:underline"
                  >
                    {fullName(r.other) || "Unnamed"}
                    <span className="text-ink-muted"> · {r.relationship}</span>
                  </Link>
                ) : (
                  <span className="text-ink-muted">
                    Private contact · {r.relationship}
                  </span>
                )}
                <form action={removeRelationship}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="contact_id" value={c.id} />
                  <Btn kind="ghost">Remove</Btn>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-card border border-border bg-surface p-4">
          <h2 className="mb-1 font-semibold">Shared with</h2>
          <p className="mb-3 text-xs text-ink-muted">
            Only the owner, the people above them, and anyone listed here can
            see this contact.
          </p>
          {shareable.length > 0 ? (
            <form action={shareContact} className="mb-3 flex gap-2">
              <input type="hidden" name="contact_id" value={c.id} />
              <select
                name="user_id"
                className="flex-1 rounded-control border border-border bg-surface-muted px-3 py-2 text-sm"
                defaultValue=""
              >
                <option value="" disabled>
                  Pick a teammate
                </option>
                {shareable.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <Btn>Share</Btn>
            </form>
          ) : null}
          {c.contact_shares.length === 0 ? (
            <p className="text-sm text-ink-muted">Not shared with anyone.</p>
          ) : null}
          <ul className="space-y-2">
            {c.contact_shares.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span>{s.user?.full_name || s.user?.email || "Teammate"}</span>
                <form action={unshareContact}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="contact_id" value={c.id} />
                  <Btn kind="ghost">Stop sharing</Btn>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="activity"
          className="scroll-mt-20 rounded-card border border-border bg-surface p-4"
        >
          <h2 className="mb-3 font-semibold">Activity</h2>
          <form action={addContactNote} className="mb-4 space-y-2">
            <input type="hidden" name="contact_id" value={c.id} />
            <textarea
              name="body"
              rows={3}
              placeholder="What happened? e.g. Called, left voicemail about Saturday showing"
              className="w-full rounded-control border border-border bg-surface-muted p-3 text-sm outline-none focus:border-primary"
            />
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col text-xs font-semibold text-ink-soft">
                When
                <input
                  type="datetime-local"
                  name="when"
                  defaultValue={localInputValue(
                    new Date(),
                    zone ?? "America/Chicago",
                  )}
                  max={localInputValue(new Date(), zone ?? "America/Chicago")}
                  className="h-tap rounded-control border border-border bg-surface-muted px-2 text-base sm:text-sm"
                />
              </label>
              <select
                name="kind"
                aria-label="What kind"
                defaultValue="note"
                className="rounded-control border border-border bg-surface-muted px-3 py-2 text-sm"
              >
                <option value="note">Note</option>
                <option value="call">Call</option>
                <option value="text">Text</option>
                <option value="email">Email</option>
                <option value="meeting">Meeting</option>
                <option value="showing">Showing</option>
              </select>
              <button className="rounded-control bg-primary px-4 py-2 text-sm font-medium text-primary-ink hover:opacity-90">
                Log it
              </button>
            </div>
          </form>
          <div
            className="mb-3 flex flex-wrap gap-1 text-sm"
            role="group"
            aria-label="Show only"
          >
            {LOG_FILTERS.map(([k, label]) => {
              const n = k
                ? (notes ?? []).filter((x) => x.kind === k).length
                : (notes ?? []).length;
              if (k && !n) return null;
              return (
                <Link
                  key={k}
                  href={`/pulse/${c.id}${k ? `?log=${k}` : ""}#activity`}
                  aria-current={logFilter === k ? "true" : undefined}
                  className={`rounded-full border px-3 py-1 ${logFilter === k ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface text-ink-soft hover:text-ink"}`}
                >
                  {label} ({n})
                </Link>
              );
            })}
          </div>
          <ul className="space-y-3">
            {(notes ?? [])
              .filter((x) => !logFilter || x.kind === logFilter)
              .map((n) => (
                <li
                  key={n.id}
                  className="rounded-control bg-surface-muted p-3 text-sm"
                >
                  <div className="mb-1 text-xs capitalize text-ink-muted">
                    {n.kind.replace("_", " ")} · {dateTime(n.occurred_at, zone)}
                    {n.user ? ` · ${n.user.full_name || n.user.email}` : ""}
                  </div>
                  <div className="whitespace-pre-wrap">{n.body}</div>
                </li>
              ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
