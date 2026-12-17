import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds, myTeamMembers } from "@/lib/services/my-accounts";
import { addWatcher, removeWatcher } from "@/lib/services/watcher-actions";
import { watcherCandidates } from "@/lib/watchers";

type Row = {
  id: string;
  user_id: string;
  user: { full_name: string | null; email: string } | null;
};

/**
 * Watchers on a deal (Trakkt T16): who on the team is following it, with
 * "Watch" / "Stop watching" for the signed-in person and an "Add" for
 * teammates. Reads as the signed-in person, so Row Level Security applies.
 */
export async function DealWatchers({ dealId }: { dealId: string }) {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data }, members, { data: auth }] = await Promise.all([
    supabase
      .from("transaction_watchers")
      .select("id, user_id, user:users(full_name, email)")
      .eq("transaction_id", dealId)
      .order("created_at")
      .returns<Row[]>(),
    myTeamMembers(supabase, accountIds),
    supabase.auth.getUser(),
  ]);
  const rows = data ?? [];
  const meId = auth.user?.id;
  const mine = rows.find((r) => r.user_id === meId);
  const others = watcherCandidates(
    members.filter((m) => m.id !== meId),
    rows.map((r) => r.user_id),
  );

  return (
    <section className="rounded-card border border-border bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">Watchers</h2>
        {mine ? (
          <form action={removeWatcher}>
            <input type="hidden" name="id" value={mine.id} />
            <button className="text-xs text-ink-muted hover:text-ink">
              Stop watching
            </button>
          </form>
        ) : meId ? (
          <form action={addWatcher}>
            <input type="hidden" name="transaction_id" value={dealId} />
            <input type="hidden" name="user_id" value={meId} />
            <button className="text-xs text-link hover:text-link-hover">
              Watch this deal
            </button>
          </form>
        ) : null}
      </div>
      {rows.length ? (
        <ul className="mb-3 space-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate">
                {r.user?.full_name || r.user?.email || "Team member"}
                {r.user_id === meId ? (
                  <span className="text-ink-muted"> (me)</span>
                ) : null}
              </span>
              {r.user_id !== meId ? (
                <form action={removeWatcher}>
                  <input type="hidden" name="id" value={r.id} />
                  <button
                    className="text-xs text-ink-muted hover:text-danger"
                    aria-label={`Remove ${r.user?.full_name || r.user?.email || "watcher"}`}
                  >
                    Remove
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-ink-muted">Nobody is watching yet.</p>
      )}
      {others.length ? (
        <form action={addWatcher} className="flex gap-2">
          <input type="hidden" name="transaction_id" value={dealId} />
          <select
            name="user_id"
            required
            defaultValue=""
            aria-label="Teammate to add"
            className="min-w-0 flex-1 rounded-control border border-border bg-surface px-2 py-2 text-sm"
          >
            <option value="" disabled>
              Add a teammate...
            </option>
            {others.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-control border border-border px-3 py-2 text-sm font-medium hover:bg-surface-muted"
          >
            Add
          </button>
        </form>
      ) : null}
    </section>
  );
}
