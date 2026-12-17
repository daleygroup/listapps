import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import {
  addDocType,
  removeDocType,
  toggleDocRequired,
  updateDocType,
} from "@/lib/services/doc-type-actions";

export const metadata = { title: "Documents" };

const small =
  "rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink";
const field =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm";
const SIDE_LABEL: Record<string, string> = {
  all: "Buyers and sellers",
  buyer: "Buyers only",
  seller: "Sellers only",
};

type DocType = {
  id: string;
  name: string;
  category: string | null;
  client_type: string;
  required: boolean;
};

function Fields({ t, cats }: { t?: DocType; cats: string[] }) {
  return (
    <>
      <In label="Document" name="name" defaultValue={t?.name} required />
      <label className="text-sm">
        <span className="mb-1 block text-xs font-medium text-ink-soft">
          Group
        </span>
        <input
          name="category"
          list="doc-groups"
          defaultValue={t?.category ?? ""}
          placeholder="General"
          className={field}
        />
        <datalist id="doc-groups">
          {cats.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-xs font-medium text-ink-soft">
          Used for
        </span>
        <select
          name="client_type"
          defaultValue={t?.client_type ?? "all"}
          className={field}
        >
          {Object.entries(SIDE_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm sm:pb-2">
        <input
          type="checkbox"
          name="required"
          value="1"
          defaultChecked={t?.required}
        />
        Required
      </label>
    </>
  );
}

/** The account's own document types, by group, for the deal checklist. */
export default async function DocumentSettings({
  searchParams,
}: PageProps<"/trakkt/settings/documents">) {
  const sp = await searchParams;
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: types }, { data: uploads }] = await Promise.all([
    supabase
      .from("document_types")
      .select("id, name, category, client_type, required")
      .in("account_id", accountIds)
      .order("category")
      .order("name")
      .returns<DocType[]>(),
    supabase
      .from("transaction_documents")
      .select("document_type_id")
      .in("account_id", accountIds)
      .not("document_type_id", "is", null)
      .limit(20000),
  ]);
  const used = new Map<string, number>();
  for (const u of uploads ?? [])
    used.set(u.document_type_id!, (used.get(u.document_type_id!) ?? 0) + 1);
  const groups = new Map<string, DocType[]>();
  for (const t of types ?? []) {
    const g = t.category || "General";
    groups.set(g, [...(groups.get(g) ?? []), t]);
  }
  const cats = [...groups.keys()];
  const grid =
    "grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_11rem_auto_auto] sm:items-end";

  return (
    <div className="space-y-6">
      <AdminTabs current="/trakkt/settings/documents" />
      <Banner error={error} />

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
        <p className="mt-1 text-sm text-ink-soft">
          The documents a deal needs. Required ones show in the checklist on
          every deal of that side until they are uploaded.
        </p>
      </div>

      <form
        action={addDocType}
        className={`${grid} rounded-card border border-border bg-surface p-4`}
      >
        <Fields cats={cats} />
        <Btn>Add</Btn>
      </form>

      {[...groups.entries()].map(([group, list]) => (
        <section key={group} className="space-y-2">
          <h2 className="font-semibold">
            {group}{" "}
            <span className="text-sm font-normal text-ink-soft">
              ({list.length}, {list.filter((t) => t.required).length} required)
            </span>
          </h2>
          <ul className="overflow-hidden rounded-card border border-border bg-surface">
            {list.map((t, i) => (
              <li
                key={t.id}
                className={`border-b border-border px-4 py-3 last:border-b-0 ${i % 2 ? "bg-surface-muted" : ""}`}
              >
                {edit === t.id ? (
                  <form action={updateDocType} className={grid}>
                    <input type="hidden" name="id" value={t.id} />
                    <Fields t={t} cats={cats} />
                    <span className="flex gap-2">
                      <Btn>Save</Btn>
                      <Link
                        href="/trakkt/settings/documents"
                        className={`${small} flex items-center`}
                      >
                        Cancel
                      </Link>
                    </span>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium [overflow-wrap:anywhere]">
                        {t.name}
                      </span>
                      <span className="block text-ink-soft">
                        {SIDE_LABEL[t.client_type] ?? t.client_type}
                        {` · ${used.get(t.id) ?? 0} uploaded`}
                      </span>
                    </span>
                    <form action={toggleDocRequired}>
                      <input type="hidden" name="id" value={t.id} />
                      <input
                        type="hidden"
                        name="required"
                        value={t.required ? "0" : "1"}
                      />
                      <button
                        className={`${small} ${t.required ? "border-link bg-link-wash text-ink" : ""}`}
                        aria-pressed={t.required}
                      >
                        {t.required ? "Required" : "Optional"}
                      </button>
                    </form>
                    <Link
                      href={`/trakkt/settings/documents?edit=${t.id}`}
                      className={small}
                    >
                      Edit
                    </Link>
                    {used.get(t.id) ? null : (
                      <form action={removeDocType}>
                        <input type="hidden" name="id" value={t.id} />
                        <button className={`${small} text-danger`}>
                          Remove
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
