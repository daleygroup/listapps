import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { fullName, phone, shortDate } from "@/lib/format";
import {
  ColumnChooser,
  PhoneSort,
  SortTh,
  type ListColumn,
} from "@/components/list/list-rule";
import { readListParams, sortRows, type SortDir } from "@/lib/list-sort";
import { CONTACT_STAGES } from "@/components/apps/ui";
import { SubTabs } from "@/components/apps/sub-tabs";

export const metadata = { title: "Pulse" };

const COLUMNS = [
  { key: "name", label: "Name" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "stage", label: "Stage" },
  { key: "source", label: "Source" },
  { key: "tags", label: "Tags" },
  {
    key: "touch",
    label: "Last touch",
    words: ["longest ago first", "most recent first"],
  },
] as const satisfies readonly ListColumn<string>[];
type ColKey = (typeof COLUMNS)[number]["key"];
const KEYS = COLUMNS.map((c) => c.key);

type Row = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  stage: string;
  tags: string[];
  lead_source: { name: string } | null;
  contact_phones: { phone_e164: string; is_primary: boolean }[];
};

export default async function PulsePage({ searchParams }: PageProps<"/pulse">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const stage = typeof sp.stage === "string" ? sp.stage : "";
  const archived = sp.show === "archived";
  const tag = typeof sp.tag === "string" ? sp.tag.trim().slice(0, 80) : "";
  const { sort, cols, colsParam } = readListParams(sp, KEYS, "name");
  const shown = COLUMNS.filter((c) => cols.includes(c.key));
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
      "id, first_name, last_name, email, stage, tags, lead_source:lead_sources(name), contact_phones(phone_e164, is_primary)",
    )
    .or(scope)
    .eq("status", archived ? "archived" : "active")
    .order("last_name", { nullsFirst: false })
    .order("first_name")
    .limit(500);
  if (stage) query = query.eq("stage", stage);
  if (tag) query = query.contains("tags", [tag]);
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
  const [{ data, error }, { data: tagged }] = await Promise.all([
    query.returns<Row[]>(),
    supabase
      .from("contacts")
      .select("tags")
      .or(scope)
      .not("tags", "eq", "{}")
      .limit(5000)
      .returns<{ tags: string[] }[]>(),
  ]);
  const tagOptions = [...new Set((tagged ?? []).flatMap((r) => r.tags))].sort(
    (x, y) => x.localeCompare(y),
  );
  const found = data ?? [];

  // Last touch: the newest logged activity per person (D-LIST, Brain canvas
  // note of December 17: it links to the person's activity timeline).
  const lastTouch = new Map<string, string>();
  if (found.length) {
    const { data: acts } = await supabase
      .from("activities")
      .select("contact_id, occurred_at")
      .in(
        "contact_id",
        found.map((c) => c.id),
      )
      .order("occurred_at", { ascending: false })
      .limit(5000);
    for (const a of acts ?? [])
      if (a.contact_id && !lastTouch.has(a.contact_id))
        lastTouch.set(a.contact_id, a.occurred_at);
  }
  const primaryPhone = (c: Row) =>
    c.contact_phones.find((x) => x.is_primary) ?? c.contact_phones[0];
  const stageLabel = (c: Row) =>
    CONTACT_STAGES.find((o) => o.value === c.stage)?.label ??
    c.stage.replace("_", " ");
  const value = (c: Row, key: ColKey) =>
    key === "name"
      ? `${c.last_name ?? ""} ${c.first_name ?? ""}`.trim()
      : key === "phone"
        ? (primaryPhone(c)?.phone_e164 ?? "")
        : key === "email"
          ? c.email
          : key === "stage"
            ? stageLabel(c)
            : key === "source"
              ? (c.lead_source?.name ?? "")
              : key === "tags"
                ? c.tags.join(", ").toLowerCase()
                : (lastTouch.get(c.id) ?? "");
  const rows = sort
    ? sortRows(found, (c) => value(c, sort.key), sort.dir)
    : found;
  const base = {
    q,
    stage,
    show: archived ? "archived" : "",
    tag,
    sort: sort?.key ?? "",
    dir: sort?.dir ?? "",
    cols: colsParam,
  };
  const href = (over: Partial<typeof base>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...over }))
      if (v) params.set(k, v);
    const qs = params.toString();
    return `/pulse${qs ? `?${qs}` : ""}`;
  };
  const touchLink = (c: Row) => {
    const at = lastTouch.get(c.id);
    return at ? (
      <Link
        href={`/pulse/${c.id}#activity`}
        className="whitespace-nowrap text-link hover:text-link-hover"
        title="Open this person's activity"
      >
        {shortDate(at.slice(0, 10))}
      </Link>
    ) : (
      <span className="text-ink-soft">Never</span>
    );
  };
  const cell = (c: Row, key: ColKey) => {
    const p = primaryPhone(c);
    switch (key) {
      case "name":
        return (
          <Link
            href={`/pulse/${c.id}`}
            className="font-medium text-ink hover:text-link"
          >
            {fullName(c) || "Unnamed"}
          </Link>
        );
      case "phone":
        return p ? (
          <a href={`tel:${p.phone_e164}`} className="hover:text-link">
            {phone(p.phone_e164)}
          </a>
        ) : (
          <span className="text-ink-soft">None</span>
        );
      case "email":
        return c.email ? (
          <a
            href={`mailto:${c.email}`}
            className="text-link hover:text-link-hover"
          >
            {c.email}
          </a>
        ) : (
          <span className="text-ink-soft">None</span>
        );
      case "stage":
        return stageLabel(c);
      case "source":
        return c.lead_source?.name ?? "";
      case "tags":
        return c.tags.join(", ");
      case "touch":
        return touchLink(c);
    }
  };

  // Phones keep the name, one status (stage) and the main date (last touch);
  // the other columns show only when chosen in Columns (Brain, Dec 17 2:35 AM).
  const phoneExtras: ColKey[] = colsParam
    ? shown
        .map((c) => c.key)
        .filter((k) => k !== "name" && k !== "stage" && k !== "touch")
    : [];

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
          <p className="text-sm text-ink-soft">{rows.length} contacts</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <form className="flex-1 sm:w-72" role="search">
            {Object.entries({ ...base, q: "" })
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
            <input
              name="q"
              defaultValue={q}
              placeholder="Search name, phone, email"
              aria-label="Search name, phone, email"
              className="h-tap w-full rounded-control border border-border bg-surface px-3 text-base outline-none focus:border-primary sm:text-sm"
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
      <div className="flex flex-wrap items-center justify-end gap-2">
        {tagOptions.length ? (
          <form className="mr-auto flex items-center gap-1 text-sm">
            {Object.entries({ ...base, tag: "" })
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
            <label htmlFor="person-tag" className="font-semibold text-ink-soft">
              Tag
            </label>
            <select
              id="person-tag"
              name="tag"
              defaultValue={tag}
              className="h-tap max-w-48 rounded-control border border-border bg-surface px-2 text-base sm:text-sm"
            >
              <option value="">Any tag</option>
              {tagOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button className="h-tap rounded-control border border-border-strong bg-surface px-3 font-semibold text-ink-soft hover:bg-surface-muted">
              Show
            </button>
          </form>
        ) : null}
        <PhoneSort
          tableFrom="lg"
          columns={COLUMNS}
          value={sort ? `${sort.key}.${sort.dir}` : "name.asc"}
          hidden={{ ...base, sort: "", dir: "" }}
        />
        <ColumnChooser
          optional={COLUMNS.filter((c) => c.key !== "name")}
          shown={cols}
          required="name"
          hidden={{ ...base, cols: "" }}
        />
      </div>
      {error ? <p className="text-sm text-danger">{error.message}</p> : null}

      <ul className="overflow-hidden rounded-card border border-border bg-surface lg:hidden">
        {rows.map((c) => (
          <li
            key={c.id}
            className="flex items-start justify-between gap-3 px-4 py-3 odd:bg-surface even:bg-surface-muted"
          >
            <div className="min-w-0">
              <Link
                href={`/pulse/${c.id}`}
                className="font-semibold text-ink hover:text-link"
              >
                {fullName(c) || "Unnamed"}
              </Link>
              <div className="text-sm text-ink-soft">{stageLabel(c)}</div>
              {phoneExtras.length ? (
                <div className="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-soft">
                  {phoneExtras.map((k) => (
                    <span key={k} className="min-w-0 break-all">
                      {cell(c, k)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="shrink-0 text-right text-sm">
              <div className="text-xs font-semibold text-ink-soft">
                Last touch
              </div>
              {touchLink(c)}
            </div>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="p-4 text-sm text-ink-soft">No one matches.</li>
        )}
      </ul>
      <div className="hidden overflow-x-auto rounded-card border border-border bg-surface lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted">
            <tr>
              {shown.map((c) => {
                const on = sort?.key === c.key;
                const next: SortDir =
                  on && sort?.dir === "asc" ? "desc" : "asc";
                return (
                  <SortTh
                    key={c.key}
                    label={c.label}
                    on={on}
                    dir={sort?.dir ?? "asc"}
                    href={href({ sort: c.key, dir: next })}
                  />
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr
                key={c.id}
                className="border-t border-border odd:bg-surface even:bg-surface-muted hover:bg-link-wash"
              >
                {shown.map((col) => (
                  <td
                    key={col.key}
                    className={`px-3 py-2 ${col.key === "email" || col.key === "source" || col.key === "tags" ? "max-w-56 truncate" : "whitespace-nowrap"}`}
                  >
                    {cell(c, col.key)}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={shown.length} className="p-4 text-ink-soft">
                  No one matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
