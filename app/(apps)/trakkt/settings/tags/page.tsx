import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import {
  addTag,
  removeTag,
  updateTag,
} from "@/lib/services/tag-settings-actions";

export const metadata = { title: "Tags" };

const small =
  "rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink";

type Tag = { id: string; name: string; color: string | null };

function ColorField({ value }: { value?: string | null }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block text-xs font-medium text-ink-soft">
        Color
      </span>
      <input
        type="color"
        name="color"
        defaultValue={value ?? "#64748b"}
        className="h-[38px] w-16 rounded-control border border-border bg-surface p-1"
      />
    </label>
  );
}

/** The account's own deal tags. */
export default async function TagSettings({
  searchParams,
}: PageProps<"/trakkt/settings/tags">) {
  const sp = await searchParams;
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: tags }, { data: links }] = await Promise.all([
    supabase
      .from("transaction_tags")
      .select("id, name, color")
      .in("account_id", accountIds)
      .order("sort_order")
      .order("name")
      .returns<Tag[]>(),
    supabase
      .from("transaction_tag_links")
      .select("tag_id")
      .in("account_id", accountIds)
      .limit(20000),
  ]);
  const used = new Map<string, number>();
  for (const l of links ?? [])
    used.set(l.tag_id, (used.get(l.tag_id) ?? 0) + 1);
  const rows = tags ?? [];
  const grid = "grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end";

  return (
    <div className="space-y-6">
      <AdminTabs current="/trakkt/settings/tags" />
      <Banner error={error} />

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tags</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Labels you can put on any deal. A tag can be removed only when no deal
          has it.
        </p>
      </div>

      <form
        action={addTag}
        className={`${grid} rounded-card border border-border bg-surface p-4`}
      >
        <In label="New tag" name="name" required />
        <ColorField />
        <Btn>Add</Btn>
      </form>

      <ul className="overflow-hidden rounded-card border border-border bg-surface">
        {rows.map((t, i) => (
          <li
            key={t.id}
            className={`border-b border-border px-4 py-3 last:border-b-0 ${i % 2 ? "bg-surface-muted" : ""}`}
          >
            {edit === t.id ? (
              <form action={updateTag} className={grid}>
                <input type="hidden" name="id" value={t.id} />
                <In label="Name" name="name" defaultValue={t.name} required />
                <ColorField value={t.color} />
                <span className="flex gap-2">
                  <Btn>Save</Btn>
                  <Link
                    href="/trakkt/settings/tags"
                    className={`${small} flex items-center`}
                  >
                    Cancel
                  </Link>
                </span>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span
                  aria-hidden
                  className="size-3 shrink-0 rounded-full border border-border"
                  style={{ background: t.color ?? "transparent" }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium [overflow-wrap:anywhere]">
                    {t.name}
                  </span>
                  <span className="block text-ink-soft">
                    {used.get(t.id) ?? 0}{" "}
                    {used.get(t.id) === 1 ? "deal" : "deals"}
                  </span>
                </span>
                <Link
                  href={`/trakkt/settings/tags?edit=${t.id}`}
                  className={small}
                >
                  Edit
                </Link>
                {used.get(t.id) ? null : (
                  <form action={removeTag}>
                    <input type="hidden" name="id" value={t.id} />
                    <button className={`${small} text-danger`}>Remove</button>
                  </form>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
