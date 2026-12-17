import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import {
  addTagToDeal,
  removeTagFromDeal,
} from "@/lib/services/deal-tag-actions";
import { tagsToAdd } from "@/lib/deal-tags";

type Link = { id: string; tag: { id: string; name: string } | null };

const control =
  "min-w-0 rounded-control border border-border bg-surface px-2 py-2 text-sm";

/**
 * Tags on a deal (Trakkt T15): the deal's tags with a remove button each,
 * a picker of the team's other tags, and a box to type a new one (creating
 * a new tag works for owners and admins only). Reads under RLS.
 */
export async function DealTags({ dealId }: { dealId: string }) {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: links }, { data: all }] = await Promise.all([
    supabase
      .from("transaction_tag_links")
      .select("id, tag:transaction_tags(id, name)")
      .eq("transaction_id", dealId)
      .returns<Link[]>(),
    supabase
      .from("transaction_tags")
      .select("id, name")
      .in("account_id", accountIds)
      .returns<{ id: string; name: string }[]>(),
  ]);
  const on = (links ?? []).filter((l) => l.tag);
  const options = tagsToAdd(
    all ?? [],
    on.map((l) => l.tag!.id),
  );

  return (
    <section className="rounded-card border border-border bg-surface p-4">
      <h2 className="mb-3 font-semibold">Tags</h2>
      {on.length ? (
        <ul className="mb-3 flex flex-wrap gap-2">
          {on
            .sort((a, b) => a.tag!.name.localeCompare(b.tag!.name))
            .map((l) => (
              <li
                key={l.id}
                className="flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 py-0.5 pl-2.5 pr-1 text-xs text-primary"
              >
                {l.tag!.name}
                <form action={removeTagFromDeal}>
                  <input type="hidden" name="id" value={l.id} />
                  <button
                    className="rounded-full px-1.5 hover:bg-primary/20"
                    aria-label={`Remove tag ${l.tag!.name}`}
                  >
                    ×
                  </button>
                </form>
              </li>
            ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-ink-muted">No tags yet.</p>
      )}
      <form action={addTagToDeal} className="flex flex-wrap gap-2">
        <input type="hidden" name="transaction_id" value={dealId} />
        {options.length ? (
          <select
            name="tag_id"
            defaultValue=""
            aria-label="Add a tag"
            className={`${control} w-full`}
          >
            <option value="">Pick a tag...</option>
            {options.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        ) : null}
        <input
          name="new_tag"
          placeholder={options.length ? "...or type a new tag" : "New tag"}
          aria-label="New tag name"
          maxLength={50}
          className={`${control} flex-1`}
        />
        <button
          type="submit"
          className="rounded-control border border-border px-3 py-2 text-sm font-medium hover:bg-surface-muted"
        >
          Add
        </button>
      </form>
    </section>
  );
}
