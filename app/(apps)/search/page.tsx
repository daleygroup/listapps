import Link from "next/link";
import type { ReactNode } from "react";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  fullName,
  money,
  phone,
  shortDate,
} from "@/lib/format";

export const metadata = { title: "Search" };

/**
 * One search across the whole system. Each section is a source; ListVault,
 * Openly and Curb add theirs here when those apps have data. Row Level
 * Security decides what each person may see; the account filter only keeps
 * ListApps staff from seeing every customer's records mixed into their own.
 */

type Name = { first_name: string | null; last_name: string | null };
type DealLite = {
  id: string;
  status: string;
  address_line1: string | null;
  city: string | null;
  sale_price: number | null;
  list_price: number | null;
  forecast_close_date: string | null;
  closed_date: string | null;
  stage: { name: string } | null;
  transaction_contacts: { contact: Name | null }[];
};

const OPEN = ["to_do", "waiting"];

export default async function SearchPage({
  searchParams,
}: PageProps<"/search">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";

  return (
    <div className="space-y-6">
      <form action="/search" role="search" className="flex max-w-2xl gap-2">
        <input
          name="q"
          type="search"
          defaultValue={q}
          autoFocus={!q}
          placeholder="Search people, deals, tasks, documents, vendors, forms..."
          className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm outline-none focus:border-link"
        />
        <button className="h-10 rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover">
          Search
        </button>
      </form>
      {q.length < 2 ? (
        <p className="text-sm text-ink-muted">
          Type at least 2 letters or 4 digits of a phone number.
        </p>
      ) : (
        <Results q={q} />
      )}
    </div>
  );
}

async function Results({ q }: { q: string }) {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data: auth } = await supabase.auth.getUser();
  const me = auth.user?.id ?? "";
  const like = `%${q.replace(/[%_,()*]/g, " ")}%`;
  const words = q
    .replace(/[%_,()*]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const digits = q.replace(/\D/g, "");

  // ----- People (D-018 scope: my accounts, mine, or shared with me) -----
  const { data: shared } = await supabase
    .from("contact_shares")
    .select("contact_id")
    .eq("shared_with_user_id", me);
  const scope = [
    `account_id.in.(${accountIds.join(",")})`,
    `owner_user_id.eq.${me}`,
    ...(shared?.length
      ? [`id.in.(${shared.map((x) => x.contact_id).join(",")})`]
      : []),
  ].join(",");

  let phoneIds: string[] = [];
  if (digits.length >= 4) {
    const { data: phones } = await supabase
      .from("contact_phones")
      .select("contact_id")
      .like("phone_e164", `%${digits}%`)
      .limit(100);
    phoneIds = (phones ?? []).map((x) => x.contact_id);
  }
  // "Ryan Acton" matches first + last; a single word matches any name field.
  const nameOr =
    words.length >= 2
      ? `and(first_name.ilike.%${words[0]}%,last_name.ilike.%${words.slice(1).join(" ")}%)`
      : null;
  const peopleQ = supabase
    .from("contacts")
    .select(
      "id, first_name, last_name, email, company, stage, status, contact_phones(phone_e164, is_primary), tasks(status), transaction_contacts(transaction:transactions(id, status, address_line1, forecast_close_date, closed_date, tasks(status)))",
    )
    .or(scope)
    .or(
      [
        `first_name.ilike.${like}`,
        `last_name.ilike.${like}`,
        `email.ilike.${like}`,
        `company.ilike.${like}`,
        ...(nameOr ? [nameOr] : []),
        ...(phoneIds.length ? [`id.in.(${phoneIds.join(",")})`] : []),
      ].join(","),
    )
    .order("last_name", { nullsFirst: false })
    .limit(25);
  const { data: peopleRaw } = await peopleQ.returns<
    (Name & {
      id: string;
      email: string | null;
      company: string | null;
      stage: string;
      status: string;
      contact_phones: { phone_e164: string; is_primary: boolean }[];
      tasks: { status: string }[];
      transaction_contacts: {
        transaction: {
          id: string;
          status: string;
          address_line1: string | null;
          forecast_close_date: string | null;
          closed_date: string | null;
          tasks: { status: string }[];
        } | null;
      }[];
    })[]
  >();
  const people = peopleRaw ?? [];
  const personIds = people.map((p) => p.id);

  // ----- Deals: by address, city, ZIP, or a matching person -----
  const { data: linked } = personIds.length
    ? await supabase
        .from("transaction_contacts")
        .select("transaction_id")
        .in("contact_id", personIds)
    : { data: [] as { transaction_id: string }[] };
  const linkedDealIds = [
    ...new Set((linked ?? []).map((l) => l.transaction_id)),
  ];
  const { data: deals } = await supabase
    .from("transactions")
    .select(
      "id, status, address_line1, city, sale_price, list_price, forecast_close_date, closed_date, stage:pipeline_stages(name), transaction_contacts(contact:contacts(first_name, last_name))",
    )
    .in("account_id", accountIds)
    .or(
      [
        `address_line1.ilike.${like}`,
        `city.ilike.${like}`,
        `postal_code.ilike.${like}`,
        ...(linkedDealIds.length ? [`id.in.(${linkedDealIds.join(",")})`] : []),
      ].join(","),
    )
    .order("forecast_close_date", { ascending: false, nullsFirst: false })
    .limit(25)
    .returns<DealLite[]>();
  const dealIds = (deals ?? []).map((d) => d.id);

  // ----- Tasks: by name, or on a matching person or deal -----
  const { data: tasks } = await supabase
    .from("tasks")
    .select(
      "id, name, status, due_on, transaction_id, contact_id, transaction:transactions(address_line1), contact:contacts(first_name, last_name)",
    )
    .in("account_id", accountIds)
    .in("status", OPEN)
    .or(
      [
        `name.ilike.${like}`,
        ...(personIds.length ? [`contact_id.in.(${personIds.join(",")})`] : []),
        ...(dealIds.length ? [`transaction_id.in.(${dealIds.join(",")})`] : []),
      ].join(","),
    )
    .order("due_on", { nullsFirst: false })
    .limit(30)
    .returns<
      {
        id: string;
        name: string;
        status: string;
        due_on: string | null;
        transaction_id: string | null;
        contact_id: string | null;
        transaction: { address_line1: string | null } | null;
        contact: Name | null;
      }[]
    >();

  // ----- Documents, vendors, and Admin setup -----
  const [{ data: docs }, { data: vendors }, { data: forms }, { data: fields }] =
    await Promise.all([
      supabase
        .from("transaction_documents")
        .select(
          "id, file_name, transaction_id, transaction:transactions(address_line1)",
        )
        .in("account_id", accountIds)
        .ilike("file_name", like)
        .limit(15)
        .returns<
          {
            id: string;
            file_name: string;
            transaction_id: string;
            transaction: { address_line1: string | null } | null;
          }[]
        >(),
      supabase
        .from("vendors")
        .select("id, category, company_name, contact_name, email, phone")
        .in("account_id", accountIds)
        .eq("archived", false)
        .or(
          `company_name.ilike.${like},contact_name.ilike.${like},email.ilike.${like},category.ilike.${like}`,
        )
        .limit(15),
      supabase
        .from("forms")
        .select("id, name")
        .in("account_id", accountIds)
        .ilike("name", like)
        .limit(10),
      supabase
        .from("custom_fields")
        .select("id, label")
        .in("account_id", accountIds)
        .ilike("label", like)
        .limit(10),
    ]);

  const total =
    people.length +
    (deals?.length ?? 0) +
    (tasks?.length ?? 0) +
    (docs?.length ?? 0) +
    (vendors?.length ?? 0) +
    (forms?.length ?? 0) +
    (fields?.length ?? 0);

  if (total === 0)
    return (
      <p className="rounded-card border border-border bg-surface px-4 py-10 text-center text-sm text-ink-muted">
        Nothing found for &ldquo;{q}&rdquo;.
      </p>
    );

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-muted">
        {total} result{total === 1 ? "" : "s"} for &ldquo;{q}&rdquo;
      </p>

      {people.length ? (
        <Section title="People" count={people.length}>
          {people.map((p) => {
            const ph =
              p.contact_phones.find((x) => x.is_primary) ?? p.contact_phones[0];
            const pDeals = p.transaction_contacts
              .map((l) => l.transaction)
              .filter((d): d is NonNullable<typeof d> => !!d);
            const isOpen = (t: { status: string }) => OPEN.includes(t.status);
            const openOnContact = p.tasks.filter(isOpen).length;
            const openOnDeals = pDeals.reduce(
              (n, d) => n + (d.tasks ?? []).filter(isOpen).length,
              0,
            );
            const open = openOnContact + openOnDeals;
            return (
              <li key={p.id} className="px-4 py-3 hover:bg-link-wash">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <Link
                    href={`/pulse/${p.id}`}
                    className="font-medium text-ink hover:text-link"
                  >
                    {fullName(p) || "Unnamed"}
                  </Link>
                  <span className="text-xs capitalize text-ink-muted">
                    {p.stage.replace("_", " ")}
                    {p.status === "archived" ? " · archived" : ""}
                  </span>
                  {ph ? (
                    <a
                      href={`tel:${ph.phone_e164}`}
                      className="text-sm text-ink-body hover:text-link"
                    >
                      {phone(ph.phone_e164)}
                    </a>
                  ) : null}
                  {p.email ? (
                    <a
                      href={`mailto:${p.email}`}
                      className="truncate text-sm text-link hover:text-link-hover"
                    >
                      {p.email}
                    </a>
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                  <span>
                    {open} open task{open === 1 ? "" : "s"}
                    {openOnDeals ? ` (${openOnDeals} on deals)` : ""}
                  </span>
                  <span>
                    {pDeals.length} deal{pDeals.length === 1 ? "" : "s"}
                  </span>
                </div>
                {pDeals.length ? (
                  <ul className="mt-2 space-y-1">
                    {pDeals.map((d) => (
                      <li
                        key={d.id}
                        className="flex flex-wrap items-center gap-2 text-sm"
                      >
                        <StatusBadge status={d.status} />
                        <Link
                          href={`/trakkt/${d.id}`}
                          className="text-ink-body hover:text-link"
                        >
                          {d.address_line1 || "No address"}
                        </Link>
                        <CloseDate d={d} />
                        {(d.tasks ?? []).filter(isOpen).length ? (
                          <span className="text-xs text-ink-muted">
                            {(d.tasks ?? []).filter(isOpen).length} open tasks
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </Section>
      ) : null}

      {deals?.length ? (
        <Section title="Deals" count={deals.length}>
          {deals.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-link-wash"
            >
              <StatusBadge status={d.status} />
              <Link
                href={`/trakkt/${d.id}`}
                className="font-medium text-ink hover:text-link"
              >
                {[d.address_line1, d.city].filter(Boolean).join(", ") ||
                  "No address"}
              </Link>
              <span className="text-ink-muted">
                {d.transaction_contacts
                  .map((c) => (c.contact ? fullName(c.contact) : ""))
                  .filter(Boolean)
                  .join(", ")}
              </span>
              {d.stage?.name ? (
                <span className="text-xs text-ink-muted">{d.stage.name}</span>
              ) : null}
              <span className="text-ink-body">
                {money(d.sale_price ?? d.list_price)}
              </span>
              <CloseDate d={d} />
            </li>
          ))}
        </Section>
      ) : null}

      {tasks?.length ? (
        <Section title="Open tasks" count={tasks.length}>
          {tasks.map((t) => (
            <li
              key={t.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-link-wash"
            >
              <Link
                href={
                  t.transaction_id
                    ? `/trakkt/${t.transaction_id}`
                    : t.contact_id
                      ? `/pulse/${t.contact_id}`
                      : "/trakkt/tasks"
                }
                className="font-medium text-ink hover:text-link"
              >
                {t.name}
              </Link>
              <span className="text-ink-muted">
                {t.transaction?.address_line1 ??
                  (t.contact ? fullName(t.contact) : "")}
              </span>
              <span
                className={`text-xs ${t.due_on && t.due_on < new Date().toISOString().slice(0, 10) ? "font-medium text-danger" : "text-ink-muted"}`}
              >
                {t.due_on ? `Due ${shortDate(t.due_on)}` : "No due date"}
              </span>
            </li>
          ))}
        </Section>
      ) : null}

      {docs?.length ? (
        <Section title="Documents" count={docs.length}>
          {docs.map((d) => (
            <li key={d.id} className="px-4 py-3 text-sm hover:bg-link-wash">
              <Link
                href={`/trakkt/${d.transaction_id}`}
                className="font-medium text-ink hover:text-link"
              >
                {d.file_name}
              </Link>
              <span className="ml-3 text-ink-muted">
                {d.transaction?.address_line1}
              </span>
            </li>
          ))}
        </Section>
      ) : null}

      {vendors?.length ? (
        <Section title="Vendors" count={vendors.length}>
          {vendors.map((v) => (
            <li
              key={v.id}
              className="flex flex-wrap gap-x-3 gap-y-1 px-4 py-3 text-sm"
            >
              <span className="font-medium text-ink">
                {v.company_name || v.contact_name}
              </span>
              <span className="capitalize text-ink-muted">{v.category}</span>
              {v.contact_name && v.company_name ? (
                <span className="text-ink-body">{v.contact_name}</span>
              ) : null}
              {v.phone ? (
                <a
                  href={`tel:${v.phone}`}
                  className="text-ink-body hover:text-link"
                >
                  {v.phone}
                </a>
              ) : null}
              {v.email ? (
                <a
                  href={`mailto:${v.email}`}
                  className="text-link hover:text-link-hover"
                >
                  {v.email}
                </a>
              ) : null}
            </li>
          ))}
        </Section>
      ) : null}

      {forms?.length || fields?.length ? (
        <Section
          title="Admin: forms and fields"
          count={(forms?.length ?? 0) + (fields?.length ?? 0)}
        >
          {(forms ?? []).map((f) => (
            <li key={f.id} className="px-4 py-3 text-sm hover:bg-link-wash">
              <Link
                href={`/trakkt/settings/forms/${f.id}`}
                className="font-medium text-ink hover:text-link"
              >
                {f.name}
              </Link>
              <span className="ml-3 text-xs text-ink-muted">Deal form</span>
            </li>
          ))}
          {(fields ?? []).map((f) => (
            <li key={f.id} className="px-4 py-3 text-sm hover:bg-link-wash">
              <Link
                href={`/trakkt/settings?tab=fields&edit=${f.id}`}
                className="font-medium text-ink hover:text-link"
              >
                {f.label}
              </Link>
              <span className="ml-3 text-xs text-ink-muted">Custom field</span>
            </li>
          ))}
        </Section>
      ) : null}
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-card border border-border bg-surface">
      <h2 className="border-b border-border bg-surface-muted px-4 py-2 text-xs font-medium uppercase tracking-wide text-ink-muted">
        {title} <span className="text-ink-faint">({count})</span>
      </h2>
      <ul className="divide-y divide-border">{children}</ul>
    </section>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`rounded-chip px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? "bg-surface-muted text-ink-muted"}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

function CloseDate({
  d,
}: {
  d: {
    status: string;
    closed_date: string | null;
    forecast_close_date: string | null;
  };
}) {
  const date = d.closed_date ?? d.forecast_close_date;
  if (!date) return null;
  return (
    <span className="text-xs text-ink-muted">
      {d.closed_date ? "Closed" : "Closing"} {shortDate(date)}
    </span>
  );
}
