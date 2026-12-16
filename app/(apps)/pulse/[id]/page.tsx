import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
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

type Contact = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  stage: string;
  tags: string[];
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
  const { data: c } = await supabase
    .from("contacts")
    .select(
      "id, first_name, last_name, email, stage, tags, lead_source:lead_sources(name), contact_phones(phone_e164, label), transaction_contacts(role, transaction:transactions(id, side, status, address_line1, city, sale_price, list_price))",
    )
    .eq("id", id)
    .maybeSingle<Contact>();
  if (!c) notFound();

  const { data: notes } = await supabase
    .from("activities")
    .select("id, kind, body, occurred_at")
    .eq("contact_id", id)
    .order("occurred_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/pulse"
          className="text-sm text-ink-muted hover:text-foreground"
        >
          ← Contacts
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">
          {fullName(c) || "Unnamed"}
        </h1>
        <p className="text-ink-muted">
          <span className="capitalize">{c.stage}</span>
          {c.lead_source ? ` · ${c.lead_source.name}` : ""}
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

      <div className="grid gap-6 lg:grid-cols-2">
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
          <h2 className="mb-3 font-semibold">Notes and activity</h2>
          <form action={addContactNote} className="mb-4 space-y-2">
            <input type="hidden" name="contact_id" value={c.id} />
            <textarea
              name="body"
              rows={3}
              placeholder="Add a note"
              className="w-full rounded-control border border-border bg-surface-muted p-3 text-sm outline-none focus:border-primary"
            />
            <button className="rounded-control bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90">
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
