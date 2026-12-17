import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { fullName, phone } from "@/lib/format";
import { CONTACT_STAGES } from "@/components/apps/ui";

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Contacts</h1>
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
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {[{ value: "", label: "All" }, ...CONTACT_STAGES].map((o) => (
          <Link
            key={o.value}
            href={`/pulse?${new URLSearchParams({ ...(o.value ? { stage: o.value } : {}), ...(q ? { q } : {}) })}`}
            className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm ${!archived && stage === o.value ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface text-ink-muted hover:text-ink"}`}
          >
            {o.label}
          </Link>
        ))}
        <Link
          href="/pulse?show=archived"
          className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm ${archived ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface text-ink-muted hover:text-ink"}`}
        >
          Archived
        </Link>
      </div>
      {error ? <p className="text-sm text-danger">{error.message}</p> : null}
      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {(data ?? []).map((c) => {
          const p =
            c.contact_phones.find((x) => x.is_primary) ?? c.contact_phones[0];
          return (
            <li key={c.id}>
              <Link
                href={`/pulse/${c.id}`}
                className="grid gap-0.5 px-4 py-3 hover:bg-surface-muted sm:grid-cols-[1fr_12rem_14rem_8rem] sm:items-center"
              >
                <div className="font-medium">{fullName(c) || "Unnamed"}</div>
                <div className="text-sm text-ink-muted">
                  {p ? phone(p.phone_e164) : ""}
                </div>
                <div className="truncate text-sm text-ink-muted">
                  {c.email ?? ""}
                </div>
                <div className="truncate text-xs text-ink-muted sm:text-right">
                  {c.lead_source?.name ?? ""}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
