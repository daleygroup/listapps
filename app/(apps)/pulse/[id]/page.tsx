import Link from "next/link";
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
import { addContactNote } from "@/lib/services/pulse-actions";
import {
  setContactStatus,
  shareContact,
  unshareContact,
  updateContact,
} from "@/lib/services/crm-actions";
import { setTaskStatus } from "@/lib/services/trakkt-actions";
import { Btn, CONTACT_STAGES, In, Pick } from "@/components/apps/ui";

type Contact = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  company: string | null;
  status: string;
  lead_source_id: string | null;
  stage: string;
  tags: string[];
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

export default async function ContactPage({
  params,
}: PageProps<"/pulse/[id]">) {
  const { id } = await params;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data: c } = await supabase
    .from("contacts")
    .select(
      "id, first_name, last_name, email, company, status, lead_source_id, stage, tags, owner_user_id, owner:users!contacts_owner_user_id_fkey(full_name, email), contact_shares(id, user:users!contact_shares_shared_with_user_id_fkey(id, full_name, email)), lead_source:lead_sources(name), contact_phones(phone_e164, label), transaction_contacts(role, transaction:transactions(id, side, status, address_line1, city, sale_price, list_price))",
    )
    .eq("id", id)
    .maybeSingle<Contact>();
  if (!c) notFound();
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

  const [{ data: notes }, { data: tasks }, { data: sources }] =
    await Promise.all([
      supabase
        .from("activities")
        .select("id, kind, body, occurred_at")
        .eq("contact_id", id)
        .order("occurred_at", { ascending: false }),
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
                    {[
                      t.due_on ? `Due ${shortDate(t.due_on)}` : null,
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

        <section className="rounded-card border border-border bg-surface p-4">
          <h2 className="mb-3 font-semibold">Notes and activity</h2>
          <form action={addContactNote} className="mb-4 space-y-2">
            <input type="hidden" name="contact_id" value={c.id} />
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
                <div className="mb-1 text-xs capitalize text-ink-muted">
                  {n.kind} · {shortDate(n.occurred_at)}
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
