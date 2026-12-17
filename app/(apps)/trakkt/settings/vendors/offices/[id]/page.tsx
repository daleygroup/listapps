import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { OfficeFields } from "@/components/apps/office-fields";
import { Btn, In } from "@/components/apps/ui";
import {
  movePersonIntoOffice,
  removePersonFromOffice,
  savePerson,
  setOfficeArchived,
  updateOffice,
} from "@/lib/services/vendor-office-actions";
import { contactLines } from "@/lib/vendor-offices";
import { VENDOR_CATEGORY_SUGGESTIONS } from "@/lib/vendors";

export const metadata = { title: "Vendor office" };

type Office = {
  id: string;
  account_id: string;
  name: string;
  kind: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  office_phone: string | null;
  fax: string | null;
  website: string | null;
  notes: string | null;
  archived: boolean;
};

type Person = {
  id: string;
  contact_name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  direct_phone: string | null;
  mobile_phone: string | null;
  fax: string | null;
  auto_add_to_deal: boolean;
  works_with_id: string | null;
  archived: boolean;
};

const box =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

function PersonFields({
  p,
  roles,
  colleagues,
}: {
  p?: Person;
  roles: string[];
  colleagues: Person[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <In
        label="Name"
        name="contact_name"
        defaultValue={p?.contact_name}
        required
      />
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-ink-muted">
          Role
        </span>
        <input
          name="title"
          list="person-roles"
          defaultValue={p?.title ?? ""}
          placeholder="e.g. Closing attorney"
          className={box}
        />
      </label>
      <In label="Email" name="email" type="email" defaultValue={p?.email} />
      <In
        label="Direct line"
        name="direct_phone"
        type="tel"
        defaultValue={p?.direct_phone}
      />
      <In
        label="Mobile"
        name="mobile_phone"
        type="tel"
        defaultValue={p?.mobile_phone}
      />
      <In
        label="Own fax (if not the office fax)"
        name="fax"
        type="tel"
        defaultValue={p?.fax}
      />
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-ink-muted">
          Works with (their lead, e.g. the loan officer)
        </span>
        <select
          name="works_with_id"
          defaultValue={p?.works_with_id ?? ""}
          className={box}
        >
          <option value="">Nobody</option>
          {colleagues
            .filter((c) => c.id !== p?.id)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {[c.contact_name, c.title].filter(Boolean).join(", ")}
              </option>
            ))}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          name="auto_add_to_deal"
          defaultChecked={p ? p.auto_add_to_deal : true}
          className="h-4 w-4"
        />
        Add automatically when this office is added to a deal
      </label>
      <datalist id="person-roles">
        {roles.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
    </div>
  );
}

export default async function OfficePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    edit?: string;
    add?: string;
    person?: string;
    error?: string;
    saved?: string;
  }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data: office } = await supabase
    .from("vendor_companies")
    .select(
      "id, account_id, name, kind, address_line1, address_line2, city, state, postal_code, office_phone, fax, website, notes, archived",
    )
    .eq("id", id)
    .in("account_id", accountIds)
    .maybeSingle<Office>();
  if (!office) notFound();

  const [
    { data: peopleRows },
    { data: loose },
    { data: roleRows },
    { data: kindRows },
  ] = await Promise.all([
    supabase
      .from("vendors")
      .select(
        "id, contact_name, title, email, phone, direct_phone, mobile_phone, fax, auto_add_to_deal, works_with_id, archived",
      )
      .eq("company_id", id)
      .order("contact_name")
      .returns<Person[]>(),
    supabase
      .from("vendors")
      .select("id, company_name, contact_name")
      .eq("account_id", office.account_id)
      .is("company_id", null)
      .eq("archived", false)
      .order("company_name")
      .returns<
        {
          id: string;
          company_name: string | null;
          contact_name: string | null;
        }[]
      >(),
    supabase
      .from("vendor_roles")
      .select("vendor_kind, name, sort_order")
      .in("account_id", accountIds)
      .eq("archived", false)
      .order("sort_order")
      .returns<{ vendor_kind: string; name: string }[]>(),
    supabase
      .from("vendor_companies")
      .select("kind")
      .in("account_id", accountIds)
      .returns<{ kind: string | null }[]>(),
  ]);
  const people = (peopleRows ?? []).filter((p) => !p.archived);
  const byId = new Map(people.map((p) => [p.id, p]));
  const kindRoles = (roleRows ?? [])
    .filter(
      (r) => r.vendor_kind.toLowerCase() === (office.kind ?? "").toLowerCase(),
    )
    .map((r) => r.name);
  const roles = [
    ...new Set([...kindRoles, ...(roleRows ?? []).map((r) => r.name)]),
  ];
  const kinds = [
    ...new Set([
      ...VENDOR_CATEGORY_SUGGESTIONS,
      ...(kindRows ?? []).map((k) => k.kind).filter((k): k is string => !!k),
    ]),
  ].sort();
  const page = `/trakkt/settings/vendors/offices/${id}`;
  const address = [
    office.address_line1,
    office.address_line2,
    [office.city, [office.state, office.postal_code].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-5">
      <AdminTabs current="/trakkt/settings/vendors/offices" />
      <Link
        href="/trakkt/settings/vendors/offices"
        className="text-sm text-link hover:text-link-hover"
      >
        ← Vendor offices
      </Link>
      <Banner error={sp.error} ok={sp.saved ? "Saved." : null} />

      <section className="rounded-card border border-border bg-surface p-4">
        {sp.edit === "1" ? (
          <form action={updateOffice} className="space-y-3">
            <input type="hidden" name="id" value={office.id} />
            <OfficeFields o={office} kinds={kinds} />
            <div className="flex gap-2">
              <Btn>Save office</Btn>
              <Link
                href={page}
                className="rounded-control border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
              >
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">
                {office.name}
                {office.archived ? (
                  <span className="ml-2 align-middle text-xs font-normal text-ink-muted">
                    (archived)
                  </span>
                ) : null}
              </h1>
              <div className="mt-1 text-sm text-ink-muted">
                {office.kind || "No type yet"}
              </div>
              <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                <dt className="text-ink-muted">Office phone</dt>
                <dd>
                  {office.office_phone ? (
                    <a
                      href={`tel:${office.office_phone.replace(/[^\d+]/g, "")}`}
                      className="text-link"
                    >
                      {office.office_phone}
                    </a>
                  ) : (
                    "-"
                  )}
                </dd>
                <dt className="text-ink-muted">Fax</dt>
                <dd>{office.fax || "-"}</dd>
                <dt className="text-ink-muted">Address</dt>
                <dd>{address || "-"}</dd>
                {office.website ? (
                  <>
                    <dt className="text-ink-muted">Website</dt>
                    <dd className="break-all">{office.website}</dd>
                  </>
                ) : null}
              </dl>
              {office.notes ? (
                <p className="mt-2 whitespace-pre-wrap text-sm">
                  {office.notes}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-4 text-sm">
              <Link
                href={`${page}?edit=1`}
                className="text-link hover:text-link-hover"
              >
                Edit office
              </Link>
              <form action={setOfficeArchived}>
                <input type="hidden" name="id" value={office.id} />
                <input
                  type="hidden"
                  name="archived"
                  value={office.archived ? "false" : "true"}
                />
                <button className="text-ink-muted hover:text-ink">
                  {office.archived ? "Restore" : "Archive"}
                </button>
              </form>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-card border border-border bg-surface">
        <h2 className="border-b border-border px-4 py-3 font-semibold">
          People at this office ({people.length})
        </h2>
        {people.length === 0 ? (
          <p className="px-4 py-3 text-sm text-ink-muted">Nobody here yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {people.map((p) => (
              <li key={p.id} className="px-4 py-3 text-sm">
                {sp.person === p.id ? (
                  <form action={savePerson} className="space-y-3">
                    <input type="hidden" name="office_id" value={office.id} />
                    <input type="hidden" name="id" value={p.id} />
                    <PersonFields p={p} roles={roles} colleagues={people} />
                    <div className="flex gap-2">
                      <Btn>Save</Btn>
                      <Link
                        href={page}
                        className="rounded-control border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
                      >
                        Cancel
                      </Link>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-ink">
                        {p.contact_name}
                        {p.title ? (
                          <span className="font-normal text-ink-muted">
                            , {p.title}
                          </span>
                        ) : null}
                      </div>
                      {p.works_with_id && byId.get(p.works_with_id) ? (
                        <div className="text-xs text-ink-muted">
                          Works with {byId.get(p.works_with_id)!.contact_name}
                        </div>
                      ) : null}
                      <div className="mt-0.5 flex flex-wrap gap-x-4 text-xs">
                        {contactLines(p, office).map((l) => (
                          <span key={l.label}>
                            <span className="text-ink-muted">{l.label} </span>
                            {l.href ? (
                              <a href={l.href} className="break-all text-link">
                                {l.value}
                              </a>
                            ) : (
                              l.value
                            )}
                          </span>
                        ))}
                      </div>
                      {p.auto_add_to_deal ? (
                        <div className="mt-1 text-xs text-success">
                          Added automatically with this office
                        </div>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-4">
                      <Link
                        href={`${page}?person=${p.id}`}
                        className="text-link hover:text-link-hover"
                      >
                        Edit
                      </Link>
                      <form action={removePersonFromOffice}>
                        <input
                          type="hidden"
                          name="office_id"
                          value={office.id}
                        />
                        <input type="hidden" name="id" value={p.id} />
                        <button className="text-ink-muted hover:text-ink">
                          Take out of office
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-4 border-t border-border p-4">
          <details open={sp.add === "1"}>
            <summary className="cursor-pointer text-sm font-semibold text-link">
              Add a new person
            </summary>
            <form action={savePerson} className="mt-3 space-y-3">
              <input type="hidden" name="office_id" value={office.id} />
              <PersonFields roles={roles} colleagues={people} />
              <Btn>Add person</Btn>
            </form>
          </details>
          {loose?.length ? (
            <form
              action={movePersonIntoOffice}
              className="flex flex-wrap items-end gap-2"
            >
              <input type="hidden" name="office_id" value={office.id} />
              <label className="block min-w-0 flex-1 text-sm">
                <span className="mb-1 block text-xs font-medium text-ink-muted">
                  Or move someone already in your vendor list into this office
                </span>
                <select
                  name="vendor_id"
                  required
                  defaultValue=""
                  className={box}
                >
                  <option value="" disabled>
                    Pick a person
                  </option>
                  {loose.map((v) => (
                    <option key={v.id} value={v.id}>
                      {[v.contact_name, v.company_name]
                        .filter(Boolean)
                        .join(" - ")}
                    </option>
                  ))}
                </select>
              </label>
              <Btn kind="ghost">Move in</Btn>
            </form>
          ) : null}
        </div>
      </section>
    </div>
  );
}
