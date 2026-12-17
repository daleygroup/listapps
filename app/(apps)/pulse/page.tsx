import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { fullName, phone } from "@/lib/format";
import { CONTACT_STAGES } from "@/components/apps/ui";
import { SubTabs } from "@/components/apps/sub-tabs";

export const metadata = { title: "Pulse" };

type Row = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  stage: string;
  lead_source: { name: string } | null;
  contact_phones: { phone_e164: string; is_primary: boolean }[];
};

export default async function PulsePage({ searchParams }: PageProps<"/pulse">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const stage = typeof sp.stage === "string" ? sp.stage : "";
  const archived = sp.show === "archived";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);

  const { data: auth } = await supabase.auth.getUser();
  const me = auth.user?.id ?? "";
  // D-018: my accounts, plus anything I own or that is shared with me.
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
  // Phone search: match on digits against stored phones.
  const digits = q.replace(/\D/g, "");
  let phoneIds: string[] = [];
  if (digits.length >= 4) {
    const { data: phones } = await supabase
      .from("contact_phones")
      .select("contact_id")
      .like("phone_e164", `%${digits}%`)
      .limit(200);
    phoneIds = (phones ?? []).map((x) => x.contact_id);
  }

  let query = supabase
    .from("contacts")
    .select(
      "id, first_name, last_name, email, stage, lead_source:lead_sources(name), contact_phones(phone_e164, is_primary)",
    )
    .or(scope)
    .eq("status", archived ? "archived" : "active")
    .order("last_name", { nullsFirst: false })
    .order("first_name")
    .limit(500);
  if (stage) query = query.eq("stage", stage);
  if (q) {
    const like = `%${q.replace(/[%_,()]/g, " ")}%`;
    query = query.or(
      [
        `first_name.ilike.${like}`,
        `last_name.ilike.${like}`,
        `email.ilike.${like}`,
        `company.ilike.${like}`,
        ...(phoneIds.length ? [`id.in.(${phoneIds.join(",")})`] : []),
      ].join(","),
    );
  }
  const { data, error } = await query.returns<Row[]>();

  return (
    <div className="space-y-5">
      <SubTabs
        current={
          archived
            ? "/pulse?show=archived"
            : stage
              ? `/pulse?stage=${stage}`
              : "/pulse"
        }
        tabs={[
          { href: "/pulse", label: "All People" },
          ...CONTACT_STAGES.map((o) => ({
            href: `/pulse?stage=${o.value}`,
            label: o.label,
          })),
          { href: "/pulse?show=archived", label: "Archived" },
        ]}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">All People</h1>
          <p className="text-sm text-ink-muted">{data?.length ?? 0} contacts</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <form className="flex-1 sm:w-72">
            {stage ? <input type="hidden" name="stage" value={stage} /> : null}
            <input
              name="q"
              defaultValue={q}
              placeholder="Search name, phone, email"
              className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </form>
          <Link
            href="/pulse/new"
            className="whitespace-nowrap rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:opacity-90"
          >
            + New contact
          </Link>
        </div>
      </div>
      {error ? <p className="text-sm text-danger">{error.message}</p> : null}
      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-muted text-xs font-medium uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Phone</th>
              <th className="hidden px-4 py-3 sm:table-cell">Email</th>
              <th className="hidden px-4 py-3 md:table-cell">Stage</th>
              <th className="hidden px-4 py-3 lg:table-cell">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(data ?? []).map((c) => {
              const p =
                c.contact_phones.find((x) => x.is_primary) ??
                c.contact_phones[0];
              return (
                <tr key={c.id} className="hover:bg-link-wash">
                  <td className="px-4 py-3">
                    <Link
                      href={`/pulse/${c.id}`}
                      className="font-medium text-ink hover:text-link"
                    >
                      {fullName(c) || "Unnamed"}
                    </Link>
                    {c.email ? (
                      <div className="truncate text-xs text-ink-muted sm:hidden">
                        {c.email}
                      </div>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-body">
                    {p ? (
                      <a
                        href={`tel:${p.phone_e164}`}
                        className="hover:text-link"
                      >
                        {phone(p.phone_e164)}
                      </a>
                    ) : (
                      <span className="text-ink-faint">None</span>
                    )}
                  </td>
                  <td className="hidden max-w-56 truncate px-4 py-3 sm:table-cell">
                    {c.email ? (
                      <a
                        href={`mailto:${c.email}`}
                        className="text-link hover:text-link-hover"
                      >
                        {c.email}
                      </a>
                    ) : (
                      <span className="text-ink-faint">None</span>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 capitalize text-ink-body md:table-cell">
                    {c.stage.replace("_", " ")}
                  </td>
                  <td className="hidden max-w-48 truncate px-4 py-3 text-ink-muted lg:table-cell">
                    {c.lead_source?.name ?? ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
