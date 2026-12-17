import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import {
  addStage,
  moveStage,
  removeStage,
  updateStage,
} from "@/lib/services/stage-actions";

export const metadata = { title: "Stages" };

const small =
  "rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink disabled:opacity-40";
const field =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm";
const SIDE_LABEL: Record<string, string> = {
  all: "Buyers and sellers",
  buyer: "Buyers only",
  seller: "Sellers only",
};

function SideSelect({ value }: { value?: string }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block text-xs font-medium text-ink-soft">
        Used for
      </span>
      <select name="applies_to" defaultValue={value ?? "all"} className={field}>
        {Object.entries(SIDE_LABEL).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

function EndBox({ checked }: { checked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm sm:pb-2">
      <input
        type="checkbox"
        name="is_terminal"
        value="1"
        defaultChecked={checked}
      />
      Final stage
    </label>
  );
}

/** The account's own transaction stages, in order. */
export default async function StagesSettings({
  searchParams,
}: PageProps<"/trakkt/settings/stages">) {
  const sp = await searchParams;
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: stages }, { data: used }, { data: lists }] = await Promise.all(
    [
      supabase
        .from("pipeline_stages")
        .select("id, name, applies_to, is_terminal")
        .in("account_id", accountIds)
        .order("sort_order")
        .order("name"),
      supabase
        .from("transactions")
        .select("stage_id")
        .in("account_id", accountIds)
        .not("stage_id", "is", null)
        .limit(10000),
      supabase
        .from("task_lists")
        .select("trigger_value")
        .in("account_id", accountIds)
        .eq("trigger_type", "stage")
        .eq("archived", false),
    ],
  );
  const deals = new Map<string, number>();
  for (const r of used ?? [])
    deals.set(r.stage_id!, (deals.get(r.stage_id!) ?? 0) + 1);
  const starts = new Map<string, number>();
  for (const l of lists ?? [])
    if (l.trigger_value)
      starts.set(l.trigger_value, (starts.get(l.trigger_value) ?? 0) + 1);
  const rows = stages ?? [];

  return (
    <div className="space-y-6">
      <AdminTabs current="/trakkt/settings/stages" />
      <Banner error={error} />

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Stages</h1>
        <p className="mt-1 text-sm text-ink-soft">
          The steps a deal moves through, in order. Renaming a stage keeps every
          task list that starts on it working. A stage can be removed only when
          no deal is in it.
        </p>
      </div>

      <form
        action={addStage}
        className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_12rem_auto_auto] sm:items-end"
      >
        <In label="New stage" name="name" required />
        <SideSelect />
        <EndBox />
        <Btn>Add</Btn>
      </form>

      <ol className="overflow-hidden rounded-card border border-border bg-surface">
        {rows.map((s, i) => (
          <li
            key={s.id}
            className={`border-b border-border px-4 py-3 last:border-b-0 ${i % 2 ? "bg-surface-muted" : ""}`}
          >
            {edit === s.id ? (
              <form
                action={updateStage}
                className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto_auto_auto] sm:items-end"
              >
                <input type="hidden" name="id" value={s.id} />
                <In label="Name" name="name" defaultValue={s.name} required />
                <SideSelect value={s.applies_to} />
                <EndBox checked={s.is_terminal} />
                <Btn>Save</Btn>
                <Link
                  href="/trakkt/settings/stages"
                  className={`${small} text-center`}
                >
                  Cancel
                </Link>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-6 text-ink-soft">{i + 1}.</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium [overflow-wrap:anywhere]">
                    {s.name}
                  </span>
                  <span className="block text-ink-soft">
                    {SIDE_LABEL[s.applies_to] ?? s.applies_to}
                    {s.is_terminal ? " · Final stage" : ""}
                    {` · ${deals.get(s.id) ?? 0} ${deals.get(s.id) === 1 ? "deal" : "deals"}`}
                    {starts.get(s.name)
                      ? ` · starts ${starts.get(s.name)} task ${starts.get(s.name) === 1 ? "list" : "lists"}`
                      : ""}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1">
                  {(["up", "down"] as const).map((dir) => (
                    <form key={dir} action={moveStage}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="dir" value={dir} />
                      <button
                        className={small}
                        disabled={
                          dir === "up" ? i === 0 : i === rows.length - 1
                        }
                        aria-label={`Move ${s.name} ${dir}`}
                      >
                        {dir === "up" ? "Up" : "Down"}
                      </button>
                    </form>
                  ))}
                  <Link
                    href={`/trakkt/settings/stages?edit=${s.id}`}
                    className={small}
                  >
                    Edit
                  </Link>
                  {deals.get(s.id) ? null : (
                    <form action={removeStage}>
                      <input type="hidden" name="id" value={s.id} />
                      <button className={`${small} text-danger`}>Remove</button>
                    </form>
                  )}
                </span>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
