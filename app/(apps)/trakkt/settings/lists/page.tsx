import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import {
  addLeadSource,
  addLostReason,
  moveLostReason,
  removeLostReason,
  renameLostReason,
  setLeadSourceArchived,
  updateLeadSource,
} from "@/lib/services/list-actions";

export const metadata = { title: "Lists" };

const small =
  "rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink";

/** P9: the account's own lead sources and lost reasons. */
export default async function ListsSettings({
  searchParams,
}: PageProps<"/trakkt/settings/lists">) {
  const sp = await searchParams;
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const showArchived = sp.archived === "1";
  const error = typeof sp.error === "string" ? sp.error : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: sources }, { data: reasons }, { data: used }] =
    await Promise.all([
      supabase
        .from("lead_sources")
        .select("id, name, group_name, archived")
        .in("account_id", accountIds)
        .order("group_name", { nullsFirst: true })
        .order("name"),
      supabase
        .from("lost_reasons")
        .select("id, name")
        .in("account_id", accountIds)
        .order("sort_order")
        .order("name"),
      supabase
        .from("transactions")
        .select("lead_source_id, lost_reason_id")
        .in("account_id", accountIds)
        .limit(10000),
    ]);
  const uses = new Map<string, number>();
  for (const r of used ?? [])
    for (const k of [r.lead_source_id, r.lost_reason_id])
      if (k) uses.set(k, (uses.get(k) ?? 0) + 1);
  const archivedCount = (sources ?? []).filter((s) => s.archived).length;
  const shownSources = (sources ?? []).filter(
    (s) => showArchived || !s.archived,
  );

  return (
    <div className="space-y-6">
      <AdminTabs current="/trakkt/settings/lists" />
      {error ? (
        <p className="rounded-control border border-danger/40 bg-danger/5 px-3 py-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Lead sources
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              Used on people in Pulse and on deals. Archive one to hide it from
              pick lists; it stays on the records that have it.
            </p>
          </div>
          {archivedCount ? (
            <Link
              href={
                showArchived
                  ? "/trakkt/settings/lists"
                  : "/trakkt/settings/lists?archived=1"
              }
              className="text-sm font-medium text-link hover:text-link-hover"
            >
              {showArchived
                ? "Hide archived"
                : `Show archived (${archivedCount})`}
            </Link>
          ) : null}
        </div>
        <form
          action={addLeadSource}
          className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        >
          <In label="New lead source" name="name" required />
          <In label="Group (optional)" name="group_name" />
          <Btn>Add</Btn>
        </form>
        <div className="overflow-hidden rounded-card border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted text-xs font-semibold uppercase tracking-wide text-ink-soft">
              <tr>
                <th className="px-4 py-3">Source</th>
                <th className="hidden px-4 py-3 sm:table-cell">Group</th>
                <th className="hidden px-4 py-3 text-right sm:table-cell">
                  Deals
                </th>
                <th className="px-4 py-3 text-right"> </th>
              </tr>
            </thead>
            <tbody>
              {shownSources.map((s, i) =>
                edit === s.id ? (
                  <tr key={s.id}>
                    <td colSpan={4} className="px-4 py-3">
                      <form
                        action={updateLeadSource}
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] sm:items-end"
                      >
                        <input type="hidden" name="id" value={s.id} />
                        <In
                          label="Name"
                          name="name"
                          defaultValue={s.name}
                          required
                        />
                        <In
                          label="Group"
                          name="group_name"
                          defaultValue={s.group_name}
                        />
                        <Btn>Save</Btn>
                        <Link
                          href="/trakkt/settings/lists"
                          className="self-center text-sm text-ink-soft hover:text-ink"
                        >
                          Cancel
                        </Link>
                      </form>
                    </td>
                  </tr>
                ) : (
                  <tr
                    key={s.id}
                    className={i % 2 ? "bg-surface-muted/60" : undefined}
                  >
                    <td className="px-4 py-2 font-medium text-ink [overflow-wrap:anywhere]">
                      {s.name}
                      {s.archived ? (
                        <span className="ml-2 text-xs font-semibold text-ink-soft">
                          Archived
                        </span>
                      ) : null}
                      <div className="text-xs font-normal text-ink-soft sm:hidden">
                        {[s.group_name, `${uses.get(s.id) ?? 0} deals`]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </td>
                    <td className="hidden px-4 py-2 text-ink-body sm:table-cell">
                      {s.group_name}
                    </td>
                    <td className="hidden px-4 py-2 text-right text-ink-body sm:table-cell">
                      {uses.get(s.id) ?? 0}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex flex-col items-end gap-2 sm:flex-row sm:justify-end">
                        <Link
                          href={`/trakkt/settings/lists?edit=${s.id}${showArchived ? "&archived=1" : ""}`}
                          className={small}
                        >
                          Edit
                        </Link>
                        <form action={setLeadSourceArchived}>
                          <input type="hidden" name="id" value={s.id} />
                          <input
                            type="hidden"
                            name="archived"
                            value={s.archived ? "false" : "true"}
                          />
                          <button className={small}>
                            {s.archived ? "Restore" : "Archive"}
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Lost reasons</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Picked on a deal when it is lost. Shown in this order.
          </p>
        </div>
        <form
          action={addLostReason}
          className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
        >
          <In label="New lost reason" name="name" required />
          <Btn>Add</Btn>
        </form>
        <ol className="overflow-hidden rounded-card border border-border bg-surface">
          {(reasons ?? []).map((r, i, all) =>
            edit === r.id ? (
              <li key={r.id} className="px-4 py-3">
                <form
                  action={renameLostReason}
                  className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"
                >
                  <input type="hidden" name="id" value={r.id} />
                  <In label="Name" name="name" defaultValue={r.name} required />
                  <Btn>Save</Btn>
                  <Link
                    href="/trakkt/settings/lists"
                    className="self-center text-sm text-ink-soft hover:text-ink"
                  >
                    Cancel
                  </Link>
                </form>
              </li>
            ) : (
              <li
                key={r.id}
                className={`flex flex-wrap items-center gap-2 px-4 py-2 text-sm ${i % 2 ? "bg-surface-muted/60" : ""}`}
              >
                <span className="w-6 text-right font-semibold text-ink-soft">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 font-medium text-ink [overflow-wrap:anywhere]">
                  {r.name}
                  <span className="ml-2 text-xs font-normal text-ink-soft">
                    {uses.get(r.id) ?? 0} deals
                  </span>
                </span>
                <div className="flex gap-2">
                  {(["up", "down"] as const).map((dir) => (
                    <form key={dir} action={moveLostReason}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="dir" value={dir} />
                      <button
                        disabled={dir === "up" ? i === 0 : i === all.length - 1}
                        aria-label={dir === "up" ? "Move up" : "Move down"}
                        className="flex h-7 w-7 items-center justify-center rounded-control border border-border text-ink-soft hover:text-ink disabled:opacity-30"
                      >
                        {dir === "up" ? "↑" : "↓"}
                      </button>
                    </form>
                  ))}
                  <Link
                    href={`/trakkt/settings/lists?edit=${r.id}`}
                    className={small}
                  >
                    Edit
                  </Link>
                  {uses.get(r.id) ? null : (
                    <form action={removeLostReason}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className={small}>Remove</button>
                    </form>
                  )}
                </div>
              </li>
            ),
          )}
        </ol>
      </section>
    </div>
  );
}
